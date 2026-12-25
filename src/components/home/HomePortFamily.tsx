import Link from 'next/link';
import { Anchor, Compass, Heart, LifeBuoy, ArrowRight } from 'lucide-react';
import {
  HOME_PORT_MEMBERS,
  HOME_PORT_PHOTO,
  SHARLA_UNDERWAY_PHOTO,
  displayName,
} from '@/data/home-port-family';

const ICONS = [Compass, Heart, Anchor, LifeBuoy] as const;

export default function HomePortFamily() {
  return (
    <section
      id="home-port-family"
      aria-labelledby="home-port-family-heading"
      className="bg-[#FAFBF4] border-b border-[#D4D7C5]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Photos */}
          <div className="lg:col-span-5 w-full min-w-0 space-y-6">
            <figure className="w-full min-w-0">
              <div className="relative w-full overflow-hidden rounded-2xl border border-[#D4D7C5] bg-[#E8EBD8] shadow-sm">
                <img
                  src={HOME_PORT_PHOTO.src}
                  alt={HOME_PORT_PHOTO.alt}
                  width={1200}
                  height={1600}
                  className="block w-full h-[340px] sm:h-[390px] object-cover object-[center_30%]"
                />
              </div>
              <figcaption className="mt-2.5 font-serif italic text-sm text-[#53717F]">
                {HOME_PORT_PHOTO.caption}
              </figcaption>
            </figure>

            <figure className="w-full min-w-0">
              <div className="relative w-full overflow-hidden rounded-2xl border border-[#D4D7C5] bg-[#E8EBD8] shadow-sm">
                <img
                  src={SHARLA_UNDERWAY_PHOTO.src}
                  alt={SHARLA_UNDERWAY_PHOTO.alt}
                  width={1200}
                  height={1600}
                  className="block w-full h-[280px] sm:h-[310px] object-cover object-[center_35%]"
                />
              </div>
              <figcaption className="mt-2.5 font-serif italic text-sm text-[#53717F]">
                {SHARLA_UNDERWAY_PHOTO.caption}
              </figcaption>
            </figure>
          </div>

          {/* Story */}
          <div className="lg:col-span-7 min-w-0 space-y-8">
            <div className="space-y-3">
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#8C6B2C]">
                Home Port · The Family
              </p>
              <h2
                id="home-port-family-heading"
                className="font-serif font-bold text-3xl sm:text-4xl tracking-tight text-[#09384E] leading-tight [text-wrap:balance]"
              >
                The Crew That Makes It Home
              </h2>
              <p className="text-sm sm:text-base text-[#2D4E5E] max-w-[65ch] leading-relaxed">
                Every blue-dot mile starts and ends with these three. Sharla, Liam and
                Ashton are the reason Sur La Mer has a home port at all, and the reason the
                skipper always checks the forecast twice. Expect them aboard for the
                warm-water legs, the canal transit, and every harbor celebration worth
                flying in for.
              </p>
            </div>

            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {HOME_PORT_MEMBERS.map((member, i) => {
                const Icon = ICONS[i % ICONS.length];
                return (
                  <li
                    key={member.id}
                    className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-5 space-y-2"
                  >
                    <div className="flex items-center gap-3">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#C39F58] text-[#1B576E]">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-sans font-bold text-base text-[#09384E] leading-tight">
                          {displayName(member)}
                        </h3>
                        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8C6B2C]">
                          {member.role}
                        </p>
                      </div>
                    </div>
                    <p className="text-sm text-[#2D4E5E] leading-relaxed">{member.aboard}</p>
                  </li>
                );
              })}
            </ul>

            <Link
              href="/join"
              className="inline-flex items-center gap-2 rounded-lg border border-[#09384E] px-5 py-2.5 text-sm font-semibold text-[#09384E] hover:bg-[#09384E] hover:text-[#FAFBF4] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#367684]"
            >
              Join the family on a leg
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
