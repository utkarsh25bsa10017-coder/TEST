package com.snapbackup.app.drive

import android.content.Context
import android.content.pm.PackageManager
import com.google.android.gms.auth.api.identity.AuthorizationRequest
import com.google.android.gms.auth.api.identity.Identity
import com.google.android.gms.common.api.ApiException
import com.google.android.gms.common.api.CommonStatusCodes
import com.google.android.gms.common.api.Scope
import com.google.android.gms.tasks.Tasks
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.TimeUnit

class DriveAuthException(msg: String) : IOException(msg)

object DriveAuth {
    /** Only files this app creates — it can't see anything else in your Drive. */
    const val SCOPE = "https://www.googleapis.com/auth/drive.file"

    fun request(): AuthorizationRequest =
        AuthorizationRequest.builder().setRequestedScopes(listOf(Scope(SCOPE))).build()

    /** Blocking; call off the main thread. Works once the user has connected in the UI. */
    fun silentToken(ctx: Context): String {
        val r = try {
            Tasks.await(Identity.getAuthorizationClient(ctx).authorize(request()), 60, TimeUnit.SECONDS)
        } catch (e: Exception) {
            throw DriveAuthException(friendlyError(e.cause ?: e))
        }
        if (r.hasResolution()) throw DriveAuthException("Google Drive needs to be reconnected. Open the app and tap Connect.")
        return r.accessToken ?: throw DriveAuthException("Google didn't return a Drive token.")
    }

    /** Blocking. Email of the connected Google account, for display. */
    fun fetchEmail(token: String): String? = runCatching {
        val c = URL("https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)")
            .openConnection() as HttpURLConnection
        c.setRequestProperty("Authorization", "Bearer $token")
        try {
            if (c.responseCode != 200) return null
            JSONObject(c.inputStream.bufferedReader().readText())
                .getJSONObject("user").optString("emailAddress").ifEmpty { null }
        } finally {
            c.disconnect()
        }
    }.getOrNull()

    fun isSetupError(e: Throwable) = (e as? ApiException)?.statusCode == CommonStatusCodes.DEVELOPER_ERROR

    fun friendlyError(e: Throwable): String = when ((e as? ApiException)?.statusCode) {
        CommonStatusCodes.DEVELOPER_ERROR ->
            "Google Drive isn't set up for this build of the app yet (needs an OAuth client for its package name and SHA-1)."
        CommonStatusCodes.NETWORK_ERROR -> "No internet connection — couldn't reach Google."
        CommonStatusCodes.CANCELED, 12501 -> "Google sign-in was cancelled."
        else -> e.message ?: "Couldn't connect to Google Drive."
    }

    /** SHA-1 of the certificate this APK is signed with — needed for the OAuth client. */
    fun signingSha1(ctx: Context): String = runCatching {
        val info = ctx.packageManager.getPackageInfo(ctx.packageName, PackageManager.GET_SIGNING_CERTIFICATES)
        val cert = info.signingInfo!!.apkContentsSigners[0].toByteArray()
        MessageDigest.getInstance("SHA-1").digest(cert).joinToString(":") { "%02X".format(it) }
    }.getOrDefault("unknown")
}
