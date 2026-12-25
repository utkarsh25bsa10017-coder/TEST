import { Fresh } from "@/components/Fresh";
import { Nav } from "@/components/Nav";
import { Skip } from "@/components/Skip";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Skip />
      <Nav />
      <main id="main" tabIndex={-1}>
        <Fresh>{children}</Fresh>
      </main>
      <footer>Practice money only. This site cannot place an order, and nothing here is investment advice.</footer>
    </>
  );
}
