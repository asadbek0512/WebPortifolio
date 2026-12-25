'use client';

import { useId, useState } from 'react';
import type { ChangeEvent, CSSProperties, FormEvent } from 'react';
import { MotionConfig, motion } from 'framer-motion';
import type { Variants } from 'framer-motion';
import { useLanguage } from '@/contexts/LanguageContext';
import { CONTACT_EMAIL, CONTACT_LINKS } from '@/data/contact';
import { CONTACT_FIELDS, CONTACT_LIMITS, hasErrors, validateContact } from '@/lib/contactValidation';
import type { ContactErrorCode, ContactErrors, ContactField, ContactInput } from '@/lib/contactValidation';
import SocialIcon from '@/components/SocialIcons';
import { SocialCards } from '@/components/SocialLinks';
import { useIsPhone } from '@/hooks/useIsPhone';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { haptic, hapticSuccess, HAPTIC_SELECT_MS } from '@/lib/haptics';

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const STAGGER_S = 0.1;
const ITEM_DURATION_S = 0.9;
const LINE_DURATION_S = 1.1;
const CARD_DURATION_S = 1.2;
const CARD_OFFSET_PX = 60;
const CARD_START_SCALE = 0.97;
const VIEWPORT_MARGIN = '-80px';
const PHONE_CARD_TILT_DEG = 11;
const PHONE_PERSPECTIVE_PX = 1000;
const PRESS_SPRING = { type: 'spring', stiffness: 520, damping: 22, mass: 0.7 } as const;
const PRESS_SCALE = 0.96;

const CONTACT_ENDPOINT = '/api/contact';
const STATUS_RATE_LIMITED = 429;
const STATUS_BAD_REQUEST = 400;
const STATUS_UNAVAILABLE = 503;

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg';

type FormStatus = 'idle' | 'submitting' | 'success' | 'error' | 'rate_limited' | 'unavailable';

const EMPTY_VALUES: ContactInput = { name: '', email: '', message: '' };

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 26, filter: 'blur(8px)' },
  visible: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: ITEM_DURATION_S, ease: EASE_OUT_EXPO },
  },
};

const lineVariants: Variants = {
  hidden: { y: '110%' },
  visible: { y: '0%', transition: { duration: LINE_DURATION_S, ease: EASE_OUT_EXPO } },
};

const containerVariants: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: STAGGER_S } },
};

function isErrorBody(value: unknown): value is { errors: ContactErrors } {
  return typeof value === 'object' && value !== null && 'errors' in value;
}

interface FieldProps {
  field: ContactField;
  label: string;
  placeholder: string;
  value: string;
  error: string | null;
  onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  disabled: boolean;
  multiline?: boolean;
  type?: string;
  autoComplete?: string;
  maxLength: number;
  counter?: string;
  inputMode?: 'text' | 'email';
  enterKeyHint?: 'next' | 'enter' | 'send';
  autoCapitalize?: 'none' | 'words' | 'sentences';
}

function Field({
  field,
  label,
  placeholder,
  value,
  error,
  onChange,
  disabled,
  multiline = false,
  type = 'text',
  autoComplete,
  maxLength,
  counter,
  inputMode = 'text',
  enterKeyHint = 'next',
  autoCapitalize = 'sentences',
}: FieldProps) {
  const uid = useId();
  const inputId = `contact-${field}`;
  const errorId = `${uid}-error`;
  const shared = {
    id: inputId,
    name: field,
    value,
    onChange,
    disabled,
    placeholder,
    maxLength,
    autoComplete,
    inputMode,
    enterKeyHint,
    autoCapitalize,
    spellCheck: type !== 'email',
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? errorId : undefined,
    className: `scroll-my-28 w-full rounded-2xl border bg-white/[0.04] px-4 py-3.5 text-base text-ink outline-none transition-[border-color,box-shadow] duration-300 placeholder:text-ink/35 disabled:opacity-60 ${
      error
        ? 'border-[#FF8A80]/70 focus:shadow-[0_0_0_3px_rgba(255,138,128,0.18)]'
        : 'border-white/10 focus:border-accent focus:shadow-[0_0_0_3px_rgba(198,255,61,0.18)]'
    }`,
  };

  return (
    <div className={multiline ? 'flex flex-1 flex-col' : undefined}>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <label htmlFor={inputId} className="text-[12px] font-medium uppercase tracking-[0.2em] text-ink/70">
          {label}
        </label>
        {counter && <span className="text-[12px] tabular-nums text-ink/45">{counter}</span>}
      </div>
      {multiline ? (
        <textarea {...shared} rows={5} className={`${shared.className} flex-1 resize-none`} />
      ) : (
        <input {...shared} type={type} />
      )}
      {error && (
        <p id={errorId} role="alert" className="mt-2 text-[13px] text-[#FF8A80]">
          {error}
        </p>
      )}
    </div>
  );
}

function Spinner() {
  return (
    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      aria-hidden="true"
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

export default function Contact() {
  const { t } = useLanguage();
  const reduced = usePrefersReducedMotion();
  const isPhone = useIsPhone();
  const [values, setValues] = useState<ContactInput>(EMPTY_VALUES);
  const [honeypot, setHoneypot] = useState('');
  const [errors, setErrors] = useState<ContactErrors>({});
  const [status, setStatus] = useState<FormStatus>('idle');

  const submitting = status === 'submitting';
  const errorText = (code: ContactErrorCode | undefined): string | null =>
    code ? t(`contact.errors.${code}`) : null;

  const handleChange =
    (field: ContactField) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const next = { ...values, [field]: event.target.value };
      setValues(next);
      if (errors[field]) {
        const stillInvalid = validateContact(next)[field];
        setErrors((prev) => ({ ...prev, [field]: stillInvalid }));
      }
    };

  const focusFirstInvalid = (found: ContactErrors): void => {
    const first = CONTACT_FIELDS.find((field) => found[field]);
    if (first) document.getElementById(`contact-${first}`)?.focus();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (submitting) return;

    const found = validateContact(values);
    setErrors(found);
    if (hasErrors(found)) {
      focusFirstInvalid(found);
      return;
    }

    setStatus('submitting');
    try {
      const response = await fetch(CONTACT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...values, website: honeypot }),
      });

      if (response.ok) {
        setStatus('success');
        hapticSuccess();
        setValues(EMPTY_VALUES);
        return;
      }
      if (response.status === STATUS_UNAVAILABLE) return setStatus('unavailable');
      if (response.status === STATUS_RATE_LIMITED) return setStatus('rate_limited');
      if (response.status === STATUS_BAD_REQUEST) {
        const body: unknown = await response.json().catch(() => null);
        if (isErrorBody(body)) {
          setErrors(body.errors);
          focusFirstInvalid(body.errors);
          return setStatus('idle');
        }
      }
      setStatus('error');
    } catch {
      setStatus('error');
    }
  };

  const mailtoHref = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
    `Portfolio message from ${values.name.trim() || 'a visitor'}`,
  )}&body=${encodeURIComponent(values.message.trim())}`;

  const statusMessage = status === 'rate_limited' ? t('contact.rate_limited') : null;

  return (
    <MotionConfig reducedMotion="user">
      <section
        id="contact"
        aria-label={t('contact.title')}
        className="relative overflow-x-clip px-5 pb-20 pt-16 font-sans md:px-12 md:pb-36 md:pt-32"
      >
        <motion.div
          className="relative mx-auto max-w-6xl"
          initial={{
            opacity: 0,
            y: reduced ? 0 : CARD_OFFSET_PX,
            scale: reduced ? 1 : CARD_START_SCALE,
            ...(isPhone && !reduced ? { rotateX: PHONE_CARD_TILT_DEG, transformPerspective: PHONE_PERSPECTIVE_PX } : {}),
          }}
          whileInView={{
            opacity: 1,
            y: 0,
            scale: 1,
            ...(isPhone && !reduced ? { rotateX: 0, transformPerspective: PHONE_PERSPECTIVE_PX } : {}),
          }}
          viewport={{ once: true, margin: VIEWPORT_MARGIN }}
          transition={{ duration: reduced ? 0 : CARD_DURATION_S, ease: EASE_OUT_EXPO }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-6 -bottom-6 top-10 -z-10 rounded-[3rem] bg-accent/25 blur-3xl"
          />

          {/* clip, not hidden: focusing a field must not scroll the card into its decorative overflow */}
          <div
            className="relative overflow-clip rounded-[2rem] p-5 text-bg shadow-[0_40px_140px_rgba(198,255,61,0.22),inset_0_1px_0_rgba(255,255,255,0.65)] sm:p-8 md:rounded-[3rem] lg:p-14"
            style={{ background: 'linear-gradient(135deg, #DDFF7F 0%, #C6FF3D 42%, #A9F23C 100%)' }}
          >
            {/* decorative layers (all clipped by the card) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-white/45 blur-3xl md:h-96 md:w-96"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-28 -left-16 h-64 w-64 rounded-full bg-[#2DE0C4]/35 blur-3xl"
            />
            {/* phones: slow-drifting aurora over the lime card */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 md:hidden">
              <span className="aurora-blob aurora-blob-a -left-10 top-1/4 h-56 w-56 bg-white/55" />
              <span className="aurora-blob aurora-blob-b -right-12 top-[55%] h-64 w-64 bg-[#2DE0C4]/45" />
              <span className="aurora-blob aurora-blob-a left-1/3 -top-10 h-40 w-40 bg-[#F6FFC4]/70" />
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-[0.07]"
              style={{
                backgroundImage:
                  'linear-gradient(#05070A 1px, transparent 1px), linear-gradient(90deg, #05070A 1px, transparent 1px)',
                backgroundSize: '44px 44px',
              }}
            />

            <div className="relative grid gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14">
              {/* copy + direct links */}
              <motion.div
                variants={containerVariants}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, margin: VIEWPORT_MARGIN }}
                className="flex min-w-0 flex-col"
              >
                <motion.p
                  variants={itemVariants}
                  className="mb-6 inline-flex w-fit items-center gap-2.5 rounded-full bg-bg px-4 py-2 text-[12px] font-medium uppercase tracking-[0.28em] text-ink/85"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_10px_rgba(198,255,61,0.9)]" />
                  {t('contact.title')}
                </motion.p>

                <h2 className="break-keep text-[clamp(2.3rem,6.2vw,5rem)] font-semibold leading-[0.98] tracking-[-0.04em]">
                  <span className="block overflow-hidden pb-[0.1em]">
                    <motion.span className="block" variants={lineVariants}>
                      {t('contact.headline_pre')}
                    </motion.span>
                  </span>
                  <span className="-mb-[0.12em] block overflow-hidden pb-[0.26em]">
                    <motion.span className="serif-accent block" variants={lineVariants}>
                      {t('contact.headline_accent')}
                    </motion.span>
                  </span>
                </h2>

                <motion.p
                  variants={itemVariants}
                  className="mt-6 max-w-md break-keep text-[15px] leading-relaxed text-bg/75 md:text-[17px]"
                >
                  {t('contact.lead')}
                </motion.p>

                <motion.div variants={itemVariants} className="mt-8 lg:mt-auto lg:pt-10">
                  <p className="mb-3 text-[12px] font-semibold uppercase tracking-[0.24em] text-bg/60">
                    {t('contact.direct_title')}
                  </p>
                  <ul className="grid gap-2.5">
                    {CONTACT_LINKS.filter((link) => link.id === 'email').map((link) => (
                      <li key={link.id} className="min-w-0">
                        <a
                          href={link.href}
                          {...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                          className={`group flex items-center gap-3.5 rounded-2xl bg-bg px-4 py-3 text-ink transition-[background-color,transform] duration-300 hover:-translate-y-0.5 hover:bg-bg ${FOCUS_RING}`}
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.07] text-accent">
                            <SocialIcon id={link.id} className="h-[18px] w-[18px]" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[11px] uppercase tracking-[0.2em] text-ink/50">
                              {t(link.labelKey)}
                            </span>
                            <span className="block truncate text-[14px] text-ink">{link.display}</span>
                          </span>
                          <span className="text-accent opacity-60 transition-opacity duration-300 group-hover:opacity-100 md:opacity-0">
                            <ArrowIcon />
                          </span>
                        </a>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-2.5">
                    <SocialCards />
                  </div>
                </motion.div>
              </motion.div>

              {/* form */}
              <div
                style={{ '--conic-fill': '#06080C' } as CSSProperties}
                className="conic-m flex min-w-0 flex-col rounded-[1.5rem] border border-white/10 bg-[#06080C] p-5 text-ink shadow-[0_24px_70px_rgba(5,7,10,0.45)] sm:p-7 md:rounded-[2rem] md:p-8"
              >
                <div aria-live="polite" role="status" className={status === 'success' ? 'my-auto' : undefined}>
                  {status === 'success' && (
                    <div className="flex min-h-[22rem] flex-col items-start justify-center gap-4">
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-bg shadow-accent-glow">
                        <svg
                          className="h-6 w-6"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.6"
                          aria-hidden="true"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 12.5l4.5 4.5L19 7.5" />
                        </svg>
                      </span>
                      <h3 className="text-[clamp(1.6rem,3vw,2.2rem)] font-semibold leading-tight tracking-[-0.02em]">
                        {t('contact.success_title')}
                      </h3>
                      <p className="text-[15px] leading-relaxed text-ink/65">{t('contact.success_text')}</p>
                      <button
                        type="button"
                        onClick={() => setStatus('idle')}
                        className={`glass mt-2 rounded-full px-5 py-2.5 text-[13px] font-semibold uppercase tracking-[0.14em] text-ink/85 transition-colors hover:border-accent/60 ${FOCUS_RING}`}
                      >
                        {t('contact.send_another')}
                      </button>
                    </div>
                  )}

                  {(status === 'unavailable' || status === 'error') && (
                    <div className="mb-5 rounded-2xl border border-accent/30 bg-accent/[0.07] p-4">
                      <p className="text-[14px] leading-relaxed text-ink/80">
                        {t(status === 'error' ? 'contact.error_generic' : 'contact.unavailable_text')}
                      </p>
                      <a
                        href={mailtoHref}
                        className={`mt-3 inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-[13px] font-semibold uppercase tracking-[0.14em] text-bg ${FOCUS_RING}`}
                      >
                        {t('contact.unavailable_cta')}
                        <ArrowIcon />
                      </a>
                    </div>
                  )}

                  {statusMessage && (
                    <p className="mb-5 rounded-2xl border border-[#FF8A80]/40 bg-[#FF8A80]/10 p-4 text-[14px] text-[#FFB3AB]">
                      {statusMessage}
                    </p>
                  )}
                </div>

                {status !== 'success' && (
                  <form onSubmit={handleSubmit} noValidate className="relative flex flex-1 flex-col gap-5">
                    <h3 className="text-[clamp(1.4rem,2.4vw,1.8rem)] font-semibold tracking-[-0.02em]">
                      {t('contact.form_title')}
                    </h3>

                    {/* honeypot: hidden from people and assistive tech, bots fill it in */}
                    <div aria-hidden="true" className="absolute h-0 w-0 overflow-hidden opacity-0">
                      <label htmlFor="contact-website">Website</label>
                      <input
                        id="contact-website"
                        name="website"
                        type="text"
                        tabIndex={-1}
                        autoComplete="off"
                        value={honeypot}
                        onChange={(event) => setHoneypot(event.target.value)}
                      />
                    </div>

                    <Field
                      field="name"
                      label={t('contact.name_label')}
                      placeholder={t('contact.name_placeholder')}
                      value={values.name}
                      error={errorText(errors.name)}
                      onChange={handleChange('name')}
                      disabled={submitting}
                      autoComplete="name"
                      autoCapitalize="words"
                      maxLength={CONTACT_LIMITS.nameMax}
                    />
                    <Field
                      field="email"
                      label={t('contact.email_label')}
                      placeholder={t('contact.email_placeholder')}
                      value={values.email}
                      error={errorText(errors.email)}
                      onChange={handleChange('email')}
                      disabled={submitting}
                      type="email"
                      inputMode="email"
                      autoCapitalize="none"
                      autoComplete="email"
                      maxLength={CONTACT_LIMITS.emailMax}
                    />
                    <Field
                      field="message"
                      label={t('contact.message_label')}
                      placeholder={t('contact.message_placeholder')}
                      value={values.message}
                      error={errorText(errors.message)}
                      onChange={handleChange('message')}
                      disabled={submitting}
                      multiline
                      enterKeyHint="enter"
                      autoComplete="off"
                      maxLength={CONTACT_LIMITS.messageMax}
                      counter={`${values.message.length}/${CONTACT_LIMITS.messageMax}`}
                    />

                    <motion.button
                      type="submit"
                      disabled={submitting}
                      onClick={() => haptic(HAPTIC_SELECT_MS)}
                      whileTap={{ scale: PRESS_SCALE }}
                      transition={PRESS_SPRING}
                      className={`group flex w-full items-center justify-center gap-2.5 min-h-[3.5rem] rounded-full bg-accent px-6 py-4 text-[15px] font-semibold uppercase tracking-[0.16em] text-bg shadow-accent-glow transition-[box-shadow,opacity] duration-300 hover:shadow-accent-glow disabled:cursor-wait disabled:opacity-80 ${FOCUS_RING}`}
                    >
                      {submitting ? (
                        <>
                          <Spinner />
                          {t('contact.sending')}
                        </>
                      ) : (
                        <>
                          {t('contact.send_button')}
                          <span className="transition-transform duration-300 group-hover:translate-x-1">
                            <ArrowIcon />
                          </span>
                        </>
                      )}
                    </motion.button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </section>
    </MotionConfig>
  );
}
