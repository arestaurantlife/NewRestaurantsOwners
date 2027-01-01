import { Helmet } from "react-helmet-async";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import terms from "@/content/terms-of-service.html?raw";

const sections: { id: string; title: string; number?: number }[] = [
  { id: "section-1", title: "Agreement to these Terms", number: 1 },
  { id: "section-2", title: "Eligibility and accounts", number: 2 },
  { id: "section-3", title: "Subscriptions, free trials, and purchases", number: 3 },
  { id: "pre-shift-playbook-2027", title: "Pre-Shift Playbook 2027 (one-time eBook purchase)" },
  { id: "section-4", title: "Your license to use our content", number: 4 },
  { id: "section-5", title: "Staff training platform", number: 5 },
  { id: "section-6", title: "Educational content, not professional advice", number: 6 },
  { id: "section-7", title: "Community, webinars, and live sessions", number: 7 },
  { id: "section-8", title: "Our intellectual property", number: 8 },
  { id: "section-9", title: "Disclaimers", number: 9 },
  { id: "section-10", title: "Limitation of liability", number: 10 },
  { id: "section-11", title: "Indemnity", number: 11 },
  { id: "section-12", title: "Suspension and termination", number: 12 },
  { id: "section-13", title: "Governing law and disputes", number: 13 },
  { id: "section-14", title: "Changes to the Services and these Terms", number: 14 },
  { id: "section-15", title: "General terms", number: 15 },
  { id: "section-16", title: "Contact us", number: 16 },
];

export default function Terms() {
  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>Terms of Service | NewRestaurantsOwners.com</title>
        <meta name="description" content="Terms of Service for NewRestaurantsOwners.com, operated by Corporate Shield Hospitality Solutions LLC." />
        <link rel="canonical" href="https://newrestaurantsowners.com/terms" />
        <meta property="og:title" content="Terms of Service | NewRestaurantsOwners.com" />
        <meta property="og:description" content="Terms of Service for NewRestaurantsOwners.com, operated by Corporate Shield Hospitality Solutions LLC." />
        <meta property="og:url" content="https://newrestaurantsowners.com/terms" />
      </Helmet>
      <Header />
      <main className="mx-auto w-full max-w-[760px] px-4 pt-28 pb-20 md:pt-32">
        <h1 className="font-display text-4xl font-bold text-primary mb-6">Terms of Service</h1>
        <nav aria-label="Terms of Service table of contents" className="border-y border-border py-5 mb-8">
          <h2 className="font-display font-semibold text-lg mb-3">Table of contents</h2>
          <ol className="list-decimal pl-5 space-y-1 text-sm leading-relaxed">
            {sections.map(({ id, title, number }) => (
              <li key={id} value={number} className={number === undefined ? "list-none" : undefined}><a href={`#${id}`} className="text-primary underline underline-offset-2 hover:text-foreground">{title}</a></li>
            ))}
          </ol>
        </nav>
        <article className="privacy-policy" dangerouslySetInnerHTML={{ __html: terms.replace("<h1>Terms of Service</h1>\n", "") }} />
      </main>
      <Footer />
    </div>
  );
}