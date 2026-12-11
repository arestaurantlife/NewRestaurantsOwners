import { Button } from "@/components/ui/button";
import { ArrowRight, Play } from "lucide-react";
import heroVideo from "@/assets/hero-restaurant-video.mp4";
import nroHeroLogo from "@/assets/nro-hero-logo.png.asset.json";
import { merge } from "@/pagebuilder/types";
import EditableText from "@/components/pagebuilder/EditableText";
import { useGo } from "@/lib/navigate";
import LaunchWaitlist from "@/components/LaunchWaitlist";
import SocialLinks, { activeSocialLinks } from "@/components/SocialLinks";

export const heroDefaults = {
  badge: "A must have by New Restaurants Owners",
  titleLead: "Master Your Restaurant's",
  titleAccent: "Financial Success",
  subtitle:
    "Get expert guidance on financial operations, labor & food costs, new hire training, and essential operational forms. Everything you need to run a profitable restaurant — all in one membership.",
  primaryCta: "Start Your Free Trial",
  secondaryCta: "Watch How It Works",
  primaryHref: "#pricing",
  secondaryHref: "#how-it-works",
  ratingText: "",
  watermark: "UNDER CONSTRUCTION - WEBSITE COMING SOON",
};

const Hero = ({ content }: { content?: Record<string, unknown> }) => {
  const c = merge(heroDefaults, content);
  const go = useGo();
  return <section className="relative min-h-screen flex items-center pt-20 pb-20 xl:pb-0">
      {/* Background Video */}
      <div className="absolute inset-0 z-0">
        <video src={heroVideo} autoPlay loop muted playsInline className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-charcoal/90 via-charcoal/70 to-charcoal/40" />
      </div>

      {/* Emblem — top right */}
      <div
        className="nro-emblem absolute top-20 right-3 z-20 h-14 w-14 animate-fade-up sm:top-24 sm:right-4 sm:h-20 sm:w-20 md:top-28 md:right-8 md:h-28 md:w-28 lg:right-12"
        style={{ animationDelay: "0.15s" }}
      >
        <div className="nro-emblem-spinner relative h-full w-full">
          <img
            src={`https://newrestaurantsowners.com${nroHeroLogo.url}`}
            alt="New Restaurants Owners — Empowering Restaurateurs"
            width={112}
            height={112}
            decoding="async"
            className="nro-emblem-face absolute inset-0 h-full w-full rounded-full border border-gold/60 bg-cream object-cover shadow-gold"
          />
          <img
            src={`https://newrestaurantsowners.com${nroHeroLogo.url}`}
            alt=""
            aria-hidden="true"
            width={112}
            height={112}
            decoding="async"
            className="nro-emblem-face nro-emblem-back absolute inset-0 h-full w-full rounded-full border border-gold/60 bg-cream object-cover shadow-gold"
          />
        </div>
      </div>

      {/* Social links — bottom right */}
      {activeSocialLinks().length > 0 ? (
        <div data-testid="hero-social" className="absolute bottom-4 right-3 z-20 flex items-center gap-2 sm:bottom-6 sm:right-4 md:right-8 lg:right-12">
          <SocialLinks linkClassName="flex h-10 w-10 items-center justify-center rounded-full border border-gold/40 bg-charcoal/50 text-primary-foreground/80 backdrop-blur-sm transition-colors hover:border-gold hover:text-gold" />
        </div>
      ) : null}

      {/* Content */}
      <div className="container mx-auto px-4 relative z-10">
        <div className="max-w-4xl">
          <div className="flex flex-wrap gap-3 mb-6 pr-16 animate-fade-up sm:pr-0" style={{
            animationDelay: "0.1s"
          }}>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gold/20 border border-gold/30">
                <span className="w-2 h-2 rounded-full bg-gold animate-pulse" />
                <EditableText field="badge" value={c.badge} plain className="text-gold text-sm font-medium" />
              </div>
              {c.watermark ? (
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gold/20 border border-gold/30">
                <EditableText field="watermark" value={c.watermark} plain className="text-gold text-sm font-medium animate-flash-gold-black" />
                </div>
              ) : null}
            </div>

          <h1 className="font-display text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-bold text-primary-foreground leading-tight mb-6 animate-fade-up" style={{
          animationDelay: "0.2s"
        }}>
            <EditableText field="titleLead" value={c.titleLead} plain />{" "}
            <EditableText field="titleAccent" value={c.titleAccent} plain className="text-gradient-gold" />
          </h1>

          <EditableText
            field="subtitle"
            value={c.subtitle}
            as="p"
            className="text-base text-primary-foreground/80 mb-8 leading-relaxed max-w-3xl animate-fade-up"
          />


          <div className="flex flex-col sm:flex-row gap-4 animate-fade-up" style={{
          animationDelay: "0.4s"
        }}>
            <Button variant="hero" size="xl" onClick={() => go(c.primaryHref)}>
              {c.primaryCta}
              <ArrowRight className="w-5 h-5" />
            </Button>
            <Button variant="heroOutline" size="xl" onClick={() => go(c.secondaryHref)}>
              <Play className="w-5 h-5" />
              {c.secondaryCta}
            </Button>
          </div>

          <LaunchWaitlist />

          {String(c.ratingText ?? "").trim() ? <div className="flex items-center gap-8 mt-10 animate-fade-up" style={{
          animationDelay: "0.5s"
        }}>
            <div className="text-primary-foreground/80">
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map(i => <svg key={i} className="w-4 h-4 text-gold fill-current" viewBox="0 0 20 20">
                    <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                  </svg>)}
              </div>
              <p className="text-sm mt-1">{c.ratingText}</p>
            </div>
          </div> : null}
        </div>
      </div>
    </section>;
};
export default Hero;
