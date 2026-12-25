'use client';

import { Children, useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import SocialIcon from '@/components/SocialIcons';
import { useLanguage } from '@/contexts/LanguageContext';
import { SOCIAL_LINKS } from '@/data/contact';
import { scrollToTarget } from '@/components/SmoothScroll';
import { haptic, HAPTIC_SELECT_MS } from '@/lib/haptics';
import type { ContactLink } from '@/data/contact';

const HERO_ID = 'home';
const CONTACT_ID = 'contact';
const FOOTER_SELECTOR = 'footer';
/** A visual viewport this much shorter than the layout viewport means the soft keyboard is open. */
const KEYBOARD_INSET_PX = 140;
const TEXT_FIELD_SELECTOR = 'input, textarea, select, [contenteditable="true"]';

/** Exposes the brand colours to Tailwind arbitrary values (`var(--brand)`, `var(--brand-bg)`). */
export function brandStyle(link: ContactLink): CSSProperties {
  return { '--brand': link.brandColor, '--brand-bg': link.brandBackground } as CSSProperties;
}

function externalProps(link: ContactLink): { target?: string; rel?: string } {
  return link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {};
}

/* ───────────────────────── round brand button ───────────────────────── */

interface SocialButtonProps {
  link: ContactLink;
  /** Size / extra classes, e.g. `h-12 w-12`. */
  className?: string;
  iconClassName?: string;
}

/** Glass round button: brand-coloured icon, brand glow + lift on hover, press shrink on tap. */
export function SocialButton({ link, className = 'h-12 w-12', iconClassName = 'h-5 w-5' }: SocialButtonProps) {
  const { t } = useLanguage();
  return (
    <a
      href={link.href}
      {...externalProps(link)}
      aria-label={t(link.ariaKey)}
      onClick={() => haptic()}
      style={brandStyle(link)}
      className={`glass press flex shrink-0 items-center justify-center rounded-full text-[var(--brand)] transition-[transform,box-shadow,border-color,background-color] duration-300 hover:-translate-y-1 hover:border-[var(--brand)] hover:bg-white/[0.08] hover:shadow-[0_0_26px_-2px_var(--brand)] active:translate-y-0 active:scale-90 motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${className}`}
    >
      <SocialIcon id={link.id} className={iconClassName} />
    </a>
  );
}

/* ───────────────────────── hero row ───────────────────────── */

interface SocialRowProps {
  className?: string;
  /** Per-item classes / inline style so the host can stagger an intro animation. */
  itemClassName?: string;
  itemStyle?: (index: number) => CSSProperties;
  /** Extra buttons rendered after the socials (behind a thin divider), same row, same item animation. */
  extra?: ReactNode;
}

/** Row of round brand buttons (touch-sized), optionally followed by extra action buttons. */
export function SocialRow({ className = '', itemClassName = '', itemStyle, extra }: SocialRowProps) {
  const { t } = useLanguage();
  const extraItems = Children.toArray(extra);
  return (
    <ul aria-label={t('social.label')} className={`flex items-center justify-center gap-2.5 sm:gap-3 ${className}`}>
      {SOCIAL_LINKS.map((link, index) => (
        <li key={link.id} className={itemClassName} style={itemStyle?.(index)}>
          <SocialButton link={link} className="h-11 w-11 min-[390px]:h-12 min-[390px]:w-12" iconClassName="h-[22px] w-[22px]" />
        </li>
      ))}
      {extraItems.length > 0 && (
        <li
          aria-hidden="true"
          className={`h-6 w-px shrink-0 bg-white/15 ${itemClassName}`}
          style={itemStyle?.(SOCIAL_LINKS.length)}
        />
      )}
      {extraItems.map((node, offset) => (
        <li key={`extra-${offset}`} className={itemClassName} style={itemStyle?.(SOCIAL_LINKS.length + 1 + offset)}>
          {node}
        </li>
      ))}
    </ul>
  );
}

/* ───────────────────────── contact cards ───────────────────────── */

/** Big brand-coloured cards for the Contact section. */
export function SocialCards() {
  const { t } = useLanguage();
  return (
    <ul aria-label={t('social.label')} className="grid grid-cols-2 gap-2.5 [&>li:last-child:nth-child(odd)]:col-span-2">
      {SOCIAL_LINKS.map((link) => (
        <li key={link.id} className="min-w-0">
          <a
            href={link.href}
            {...externalProps(link)}
            aria-label={t(link.ariaKey)}
            style={brandStyle(link)}
            className="group press flex h-full min-h-[5.5rem] flex-col justify-between gap-3 rounded-2xl bg-bg p-3.5 text-ink ring-1 ring-white/10 transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:ring-[var(--brand)] hover:shadow-[0_10px_34px_-8px_var(--brand)] active:translate-y-0 active:scale-[0.97] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          >
            <span
              style={{ background: 'var(--brand-bg)' }}
              className="flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-[0_6px_20px_-6px_var(--brand)] ring-1 ring-white/20 transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none"
            >
              <SocialIcon id={link.id} className="h-6 w-6" />
            </span>
            <span className="min-w-0">
              <span className="block text-[11px] uppercase tracking-[0.2em] text-ink/55">{t(link.labelKey)}</span>
              <span className="block truncate text-[13px] text-ink">{link.display}</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

/* ───────────────────────── floating dock ───────────────────────── */

/** `true` while the element returned by `find` intersects the viewport (observer-driven). */
function useInView(find: () => Element | null): boolean {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const element = find();
    if (!element) return undefined;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting));
    observer.observe(element);
    return () => observer.disconnect();
    // `find` is a stable module-level lookup supplied by the caller
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return inView;
}

const findHero = (): Element | null => document.getElementById(HERO_ID);
const findContact = (): Element | null => document.getElementById(CONTACT_ID);
const findFooter = (): Element | null => document.querySelector(FOOTER_SELECTOR);

/** `true` once the page was scrolled beyond the hero. */
function usePastHero(): boolean {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const hero = findHero();
    if (!hero) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      setPast(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);
  return past;
}

/** `true` while a text field has focus or the soft keyboard is open. */
function useTyping(): boolean {
  const [fieldFocused, setFieldFocused] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    const onFocusIn = (event: FocusEvent) => {
      setFieldFocused(event.target instanceof Element && event.target.matches(TEXT_FIELD_SELECTOR));
    };
    const onFocusOut = () => setFieldFocused(false);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);

    const viewport = window.visualViewport;
    const onResize = () => {
      if (viewport) setKeyboardOpen(window.innerHeight - viewport.height > KEYBOARD_INSET_PX);
    };
    viewport?.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      viewport?.removeEventListener('resize', onResize);
    };
  }, []);

  return fieldFocused || keyboardOpen;
}

/**
 * Floating social dock. Desktop (xl+): vertical glass pill on the left edge. Smaller screens:
 * compact bottom pill. Appears after the hero; hides over the Contact section, near the footer
 * and while a text field has focus / the keyboard is open.
 */
export function SocialDock() {
  const { t } = useLanguage();
  const pastHero = usePastHero();
  const contactInView = useInView(findContact);
  const footerInView = useInView(findFooter);
  const typing = useTyping();
  const visible = pastHero && !contactInView && !footerInView && !typing;

  return (
    <div className="social-dock pointer-events-none fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex justify-center xl:inset-x-auto xl:bottom-0 xl:left-3 xl:top-0 xl:items-center">
      <nav
        aria-label={t('social.label')}
        className={`glass-strong glass-keep flex items-center gap-1.5 rounded-full p-1.5 transition-[opacity,transform,visibility] duration-500 motion-reduce:transition-none xl:flex-col ${
          visible
            ? 'pointer-events-auto visible translate-y-0 opacity-100 xl:translate-x-0'
            : 'pointer-events-none invisible translate-y-6 opacity-0 xl:translate-y-0 xl:-translate-x-6'
        }`}
      >
        {/* phones: a sticky "Let's talk" action lives in the same pill */}
        <a
          href={`#${CONTACT_ID}`}
          onClick={(event) => {
            event.preventDefault();
            haptic(HAPTIC_SELECT_MS);
            scrollToTarget(`#${CONTACT_ID}`);
          }}
          className="press mr-0.5 inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-accent px-4 text-[13px] font-semibold text-bg shadow-accent-glow max-[379px]:w-11 max-[379px]:px-0 md:hidden xl:hidden"
        >
          <span className="max-[379px]:sr-only">{t('hero.cta_primary')}</span>
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </a>
        {SOCIAL_LINKS.map((link) => (
          <SocialButton key={link.id} link={link} className="h-11 w-11" iconClassName="h-5 w-5" />
        ))}
      </nav>
    </div>
  );
}
