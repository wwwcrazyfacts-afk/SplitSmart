import { useState } from 'react';
import { MotionConfig, motion, useReducedMotion } from 'motion/react';
import { BrandMark } from './BrandMark';
import {
  IconArrowRight,
  IconCheck,
  IconClose,
  IconMenu,
} from './Icons';
import { LandingProductPreview } from './LandingProductPreview';
import { LegalModal, type LegalDocType } from './LegalModal';
import campusPhoto from '../assets/images/students_campus_finance_1796792976721.jpg';
import dinnerPhoto from '../assets/images/friends_group_dinner_1796884149276.jpg';
import tripPhoto from '../assets/images/friends_weekend_trip_1796884150761.jpg';

interface LandingPageProps {
  onGetStarted: () => void;
  onSignIn: () => void;
}

const EASE_CURVE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function LandingPage({ onGetStarted, onSignIn }: LandingPageProps) {
  const prefersReducedMotion = useReducedMotion();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [legalDoc, setLegalDoc] = useState<LegalDocType | null>(null);

  const revealProps = (delay = 0) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 14 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, amount: 0.16 },
          transition: { duration: 0.45, delay, ease: EASE_CURVE },
        };

  const markImageBroken = (key: string) => {
    setBrokenImages((prev) => ({ ...prev, [key]: true }));
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#F7F9F7] text-[#202B26]">
        {/* Section 1: Navigation */}
        <header className="sticky top-0 z-30 bg-[#FFFFFF]/95 backdrop-blur-sm border-b border-[#E5EBE7]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[72px] sm:h-[76px] flex items-center justify-between gap-6 sm:gap-8">
            <a
              href="#top"
              className="whitespace-nowrap shrink-0 flex items-center rounded-md py-1"
            >
              <BrandMark size="sm" />
            </a>

            <nav
              aria-label="Primary navigation"
              className="hidden md:flex items-center gap-8 text-sm font-medium text-[#68756E]"
            >
              <a
                href="#features"
                className="ss-nav-link hover:text-[#18352D] transition-colors duration-150 whitespace-nowrap shrink-0"
              >
                Features
              </a>
              <a
                href="#how-it-works"
                className="ss-nav-link hover:text-[#18352D] transition-colors duration-150 whitespace-nowrap shrink-0"
              >
                How it works
              </a>
              <a
                href="#problem"
                className="ss-nav-link hover:text-[#18352D] transition-colors duration-150 whitespace-nowrap shrink-0"
              >
                About
              </a>
            </nav>

            <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
              <button
                type="button"
                onClick={onSignIn}
                className="hidden sm:inline-flex px-3.5 py-2 text-sm font-medium text-[#68756E] hover:text-[#18352D] rounded-lg hover:bg-[#F7F9F7] transition-colors duration-150 whitespace-nowrap shrink-0"
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={onGetStarted}
                className="px-4 py-2.5 text-sm font-semibold text-white bg-[#137C58] hover:bg-[#0F6648] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0"
              >
                Get started
              </button>
              <button
                type="button"
                onClick={() => setMobileNavOpen((prev) => !prev)}
                aria-expanded={mobileNavOpen}
                aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
                className="md:hidden p-2 text-[#202B26] hover:bg-[#F7F9F7] rounded-lg min-h-[44px] min-w-[44px] inline-flex items-center justify-center transition-colors duration-150"
              >
                {mobileNavOpen ? <IconClose className="w-5 h-5" /> : <IconMenu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {mobileNavOpen && (
            <div className="md:hidden border-t border-[#E5EBE7] bg-[#FFFFFF] px-4 py-4 space-y-1.5">
              <nav aria-label="Mobile navigation" className="flex flex-col space-y-1 text-sm font-medium">
                <a
                  href="#features"
                  onClick={() => setMobileNavOpen(false)}
                  className="px-3 py-2.5 rounded-lg text-[#202B26] hover:bg-[#F7F9F7] transition-colors"
                >
                  Features
                </a>
                <a
                  href="#how-it-works"
                  onClick={() => setMobileNavOpen(false)}
                  className="px-3 py-2.5 rounded-lg text-[#202B26] hover:bg-[#F7F9F7] transition-colors"
                >
                  How it works
                </a>
                <a
                  href="#problem"
                  onClick={() => setMobileNavOpen(false)}
                  className="px-3 py-2.5 rounded-lg text-[#202B26] hover:bg-[#F7F9F7] transition-colors"
                >
                  About
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    onSignIn();
                  }}
                  className="text-left px-3 py-2.5 rounded-lg text-[#137C58] hover:bg-[#F7F9F7] transition-colors"
                >
                  Sign in
                </button>
              </nav>
            </div>
          )}
        </header>

        <main id="top">
          {/* Section 2: Hero */}
          <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-16 sm:pt-14 sm:pb-20 lg:pt-20 lg:pb-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="ss-hero-kicker text-xs font-semibold text-[#137C58] mb-3.5">
                  Smart Group Budgeting for Students
                </p>
                <h1
                  className="ss-hero-title font-bold text-[#18352D] leading-[1.07] max-w-xl"
                  style={{ fontSize: 'clamp(2.25rem, 4.1vw, 3.6rem)', textWrap: 'balance' }}
                >
                  Good times. Shared bills. No awkward maths.
                </h1>
                <p className="ss-hero-copy mt-5 sm:mt-6 text-base sm:text-lg text-[#68756E] leading-relaxed max-w-lg">
                  Split expenses with friends, track who paid, and settle up without the confusion.
                </p>

                <div className="ss-hero-actions mt-8 flex flex-wrap items-center gap-3.5">
                  <button
                    type="button"
                    onClick={onGetStarted}
                    className="group inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#137C58] hover:bg-[#0F6648] rounded-lg transition-colors duration-200 whitespace-nowrap shrink-0 min-h-[44px]"
                  >
                    <span>Get started free</span>
                    <IconArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </button>
                  <a
                    href="#how-it-works"
                    className="group inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-[#202B26] bg-[#FFFFFF] border border-[#E5EBE7] hover:border-[#137C58]/50 hover:bg-[#F0F4F1] rounded-lg transition-colors duration-200 whitespace-nowrap shrink-0 min-h-[44px]"
                  >
                    <span>See how it works</span>
                  </a>
                </div>

                <div className="ss-hero-meta mt-9 pt-6 border-t border-[#E5EBE7] flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#68756E]">
                  <span>Equal, custom &amp; percentage splits</span>
                  <span aria-hidden="true">·</span>
                  <span>Multi-currency trip conversion</span>
                  <span aria-hidden="true">·</span>
                  <span>Group &amp; category budgets</span>
                </div>
              </div>

              {/* Right Column: Interactive Three-Tab Product Explainer */}
              <div className="lg:col-span-6 ss-hero-preview">
                <LandingProductPreview onGetStarted={onGetStarted} />
              </div>
            </div>
          </section>

          {/* Section 3: Everyday Scenarios & Lifestyle Composition */}
          <section id="problem" className="border-t border-[#E5EBE7] bg-[#FFFFFF] py-16 lg:py-24">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
              <motion.div {...revealProps(0)} className="max-w-2xl">
                <p className="text-xs font-semibold text-[#137C58]">Why SplitSmart Exists</p>
                <h2
                  className="mt-2.5 text-3xl sm:text-4xl font-bold text-[#18352D]"
                  style={{ textWrap: 'balance' }}
                >
                  The trip was fun. Splitting the bill wasn&apos;t.
                </h2>
                <p className="mt-4 text-base text-[#68756E] leading-relaxed">
                  Group chats quickly bury receipts under dozens of messages. Spreadsheets turn one
                  simple outing into a weekend chore. SplitSmart keeps shared spending clear from
                  the first receipt to the final repayment.
                </p>
              </motion.div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
                {/* Left: Editorial Photography Composition */}
                <motion.div
                  {...revealProps(0.06)}
                  className="lg:col-span-7 flex flex-col gap-5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <figure className="border border-[#E5EBE7] rounded-xl overflow-hidden bg-[#F7F9F7] flex flex-col">
                      <div className="aspect-[4/3] bg-[#F0F4F1] overflow-hidden">
                        {!brokenImages.dinner ? (
                          <img
                            src={dinnerPhoto}
                            alt="Friends sharing a casual dinner together at a wooden cafe table"
                            referrerPolicy="no-referrer"
                            onError={() => markImageBroken('dinner')}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center p-6 text-xs text-[#68756E]">
                            Group dinners
                          </div>
                        )}
                      </div>
                      <figcaption className="p-4 sm:p-5 flex-1">
                        <div className="text-sm font-semibold text-[#18352D]">Group dinners</div>
                        <p className="mt-1 text-xs text-[#68756E] leading-relaxed">
                          Divide shared meals evenly or assign custom item shares right at the
                          table.
                        </p>
                      </figcaption>
                    </figure>

                    <figure className="border border-[#E5EBE7] rounded-xl overflow-hidden bg-[#F7F9F7] flex flex-col">
                      <div className="aspect-[4/3] bg-[#F0F4F1] overflow-hidden">
                        {!brokenImages.trip ? (
                          <img
                            src={tripPhoto}
                            alt="College friends pausing at a scenic coastal overlook during a weekend road trip"
                            referrerPolicy="no-referrer"
                            onError={() => markImageBroken('trip')}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center p-6 text-xs text-[#68756E]">
                            Weekend trips
                          </div>
                        )}
                      </div>
                      <figcaption className="p-4 sm:p-5 flex-1">
                        <div className="text-sm font-semibold text-[#18352D]">Weekend trips</div>
                        <p className="mt-1 text-xs text-[#68756E] leading-relaxed">
                          Log fuel, homestays, and transit across days without losing track of who
                          paid.
                        </p>
                      </figcaption>
                    </figure>
                  </div>

                  {/* Wide Horizontal Editorial Feature */}
                  <figure className="border border-[#E5EBE7] rounded-xl overflow-hidden bg-[#F7F9F7] grid grid-cols-1 sm:grid-cols-12 flex-1">
                    <div className="sm:col-span-6 aspect-[4/3] bg-[#F0F4F1] overflow-hidden">
                      {!brokenImages.campus ? (
                        <img
                          src={campusPhoto}
                          alt="Roommates organizing shared apartment bills and semester budgets together"
                          referrerPolicy="no-referrer"
                          onError={() => markImageBroken('campus')}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center p-6 text-xs text-[#68756E]">
                          Shared accommodation and roommates
                        </div>
                      )}
                    </div>
                    <figcaption className="sm:col-span-6 p-5 sm:p-6 flex flex-col justify-center">
                      <span className="text-xs font-semibold text-[#137C58]">
                        Accommodation &amp; roommates
                      </span>
                      <h3 className="mt-1.5 text-base font-semibold text-[#18352D] leading-snug">
                        Shared flats, utilities, and everyday roommate expenses
                      </h3>
                      <p className="mt-2 text-xs sm:text-sm text-[#68756E] leading-relaxed">
                        Keep monthly rent, internet bills, groceries, and shared supplies organized
                        with clear member balances all semester.
                      </p>
                    </figcaption>
                  </figure>
                </motion.div>

                {/* Right: Everyday Scenarios Breakdown */}
                <motion.div
                  {...revealProps(0.12)}
                  className="lg:col-span-5 bg-[#F7F9F7] border border-[#E5EBE7] rounded-xl p-6 sm:p-8 flex flex-col justify-between"
                >
                  <div>
                    <h3 className="text-base font-semibold text-[#18352D]">
                      Built for the bills friends actually share
                    </h3>
                    <dl className="mt-5 divide-y divide-[#E5EBE7]">
                      {[
                        {
                          title: 'Group dinners',
                          desc: 'Handle shared starters, drinks, and different meal totals cleanly.',
                        },
                        {
                          title: 'Weekend trips',
                          desc: 'Track multi-day transport, stays, and tickets across different payers.',
                        },
                        {
                          title: 'Shared accommodation',
                          desc: 'Keep hostel deposits, utilities, and Wi-Fi bills visible to everyone.',
                        },
                        {
                          title: 'Roommate expenses',
                          desc: 'Log groceries and household essentials before small receipts pile up.',
                        },
                        {
                          title: 'Group purchases',
                          desc: 'Split textbooks, lab kits, event decor, or shared gifts accurately.',
                        },
                      ].map((scenario) => (
                        <div key={scenario.title} className="py-3.5 first:pt-2">
                          <dt className="text-sm font-semibold text-[#202B26]">{scenario.title}</dt>
                          <dd className="mt-1 text-xs text-[#68756E] leading-relaxed">
                            {scenario.desc}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>

                  <div className="pt-5 border-t border-[#E5EBE7] mt-4">
                    <button
                      type="button"
                      onClick={onGetStarted}
                      className="group inline-flex items-center gap-2 text-sm font-semibold text-[#137C58] hover:text-[#0F6648] transition-colors duration-150"
                    >
                      <span>Start tracking with your group</span>
                      <IconArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                    </button>
                  </div>
                </motion.div>
              </div>
            </div>
          </section>

          {/* Section 4: How It Works */}
          <section id="how-it-works" className="border-t border-[#E5EBE7] bg-[#F7F9F7] py-16 lg:py-24">
            <div className="max-w-7xl mx-auto px-4 sm:px-6">
              <motion.div {...revealProps(0)} className="max-w-2xl mb-12">
                <p className="text-xs font-semibold text-[#137C58]">How It Works</p>
                <h2
                  className="mt-2.5 text-3xl sm:text-4xl font-bold text-[#18352D]"
                  style={{ textWrap: 'balance' }}
                >
                  Three clear steps from shared bill to settled ledger
                </h2>
              </motion.div>

              <div className="relative">
                {/* Subtle Desktop Connecting Line */}
                <div
                  aria-hidden="true"
                  className="hidden lg:block absolute top-11 left-12 right-12 h-px bg-[#E5EBE7]"
                />

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 relative">
                  {[
                    {
                      step: '01',
                      title: 'Create your group.',
                      desc: 'Add friends and organise shared expenses.',
                      previewTitle: 'Group setup',
                      previewRows: [
                        'Group name, currency & description',
                        'Add group members & roles',
                        'Set an optional group budget limit',
                      ],
                    },
                    {
                      step: '02',
                      title: 'Add expenses.',
                      desc: 'Record who paid and choose how to split the amount.',
                      previewTitle: 'Expense entry',
                      previewRows: [
                        'Select payer & participating members',
                        'Choose Equal, Custom, or Percentage',
                        'Attach optional receipt & category',
                      ],
                    },
                    {
                      step: '03',
                      title: 'Settle up.',
                      desc: 'See balances and understand who needs to pay whom.',
                      previewTitle: 'Clear repayments',
                      previewRows: [
                        'View net owed vs to receive',
                        'Review minimum transfer paths',
                        'Confirm offline settlements explicitly',
                      ],
                    },
                  ].map((item, idx) => (
                    <motion.div
                      key={item.step}
                      {...revealProps(idx * 0.06)}
                      className="bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6 flex flex-col justify-between transition-colors duration-200 hover:border-[#137C58]/40"
                    >
                      <div>
                        <div className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#F7F9F7] border border-[#E5EBE7] font-mono text-xs font-semibold text-[#137C58]">
                          {item.step}
                        </div>
                        <h3 className="mt-5 text-lg font-bold text-[#18352D]">{item.title}</h3>
                        <p className="mt-2 text-sm text-[#68756E] leading-relaxed">{item.desc}</p>
                      </div>

                      <div className="mt-6 pt-4 border-t border-[#E5EBE7]">
                        <div className="text-xs font-medium text-[#68756E] mb-2.5">
                          {item.previewTitle}
                        </div>
                        <ul className="space-y-2">
                          {item.previewRows.map((row) => (
                            <li key={row} className="flex items-center gap-2 text-xs text-[#202B26]">
                              <IconCheck className="w-3.5 h-3.5 text-[#137C58] shrink-0" />
                              <span>{row}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Section 5: Features */}
          <section id="features" className="border-t border-[#E5EBE7] bg-[#FFFFFF] py-16 lg:py-24">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
              <motion.div {...revealProps(0)} className="lg:col-span-4 lg:sticky lg:top-24">
                <p className="text-xs font-semibold text-[#137C58]">Capabilities</p>
                <h2
                  className="mt-2.5 text-3xl sm:text-4xl font-bold text-[#18352D]"
                  style={{ textWrap: 'balance' }}
                >
                  Every calculation verified. Nothing hidden.
                </h2>
                <p className="mt-4 text-sm text-[#68756E] leading-relaxed">
                  Every tool you need to record shared bills, manage group budgets, and settle
                  balances clearly with your friends.
                </p>
                <div className="mt-6">
                  <button
                    type="button"
                    onClick={onGetStarted}
                    className="group inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#137C58] hover:bg-[#0F6648] rounded-lg transition-colors duration-200 min-h-[42px]"
                  >
                    <span>Get started free</span>
                    <IconArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </button>
                </div>
              </motion.div>

              <motion.div
                {...revealProps(0.06)}
                className="lg:col-span-8 bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl divide-y divide-[#E5EBE7]"
              >
                {[
                  {
                    num: '01',
                    title: 'Group management',
                    desc: 'Create, edit, and organize roommate, trip, and academic project groups with scoped budgets and member roles.',
                  },
                  {
                    num: '02',
                    title: 'Equal expense splitting',
                    desc: 'Divide bills fairly across selected group members with clean cent-level rounding so shares always add up.',
                  },
                  {
                    num: '03',
                    title: 'Custom expense splitting',
                    desc: 'Assign exact itemized amounts per participant with live checks ensuring shares match the bill.',
                  },
                  {
                    num: '04',
                    title: 'Percentage-based splitting',
                    desc: 'Allocate expenses by custom percentages that always total 100% cleanly.',
                  },
                  {
                    num: '05',
                    title: 'Expense history',
                    desc: 'Search, filter by group, category, payer, or date range, inspect split breakdowns, attach receipts, and export CSV.',
                  },
                  {
                    num: '06',
                    title: 'Balance tracking',
                    desc: 'Automatically compute total paid, fair share, and net balance for every member as expenses are added or edited.',
                  },
                  {
                    num: '07',
                    title: 'Settlement suggestions',
                    desc: 'Minimize the number of repayments needed to clear a group and record confirmed offline settlements.',
                  },
                  {
                    num: '08',
                    title: 'Budget management',
                    desc: 'Configure monthly, group, and category-wise spending limits with clear 80% threshold warnings.',
                  },
                  {
                    num: '09',
                    title: 'Spending insights',
                    desc: 'Explore real category shares, group spending progress, monthly trends, and individual contribution reports.',
                  },
                  {
                    num: '10',
                    title: 'Multi-currency trip conversion',
                    desc: 'Set a base currency per trip and automatically convert foreign-currency receipts using live exchange rates with optional custom overrides.',
                  },
                ].map((feat) => (
                  <div
                    key={feat.num}
                    className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6 items-baseline hover:bg-[#F7F9F7]/70 transition-colors duration-150"
                  >
                    <div className="sm:col-span-4 flex items-baseline gap-3">
                      <span className="font-mono text-xs font-semibold text-[#137C58]">
                        {feat.num}.
                      </span>
                      <h3 className="text-sm font-semibold text-[#18352D]">{feat.title}</h3>
                    </div>
                    <p className="sm:col-span-8 text-xs sm:text-sm text-[#68756E] leading-relaxed">
                      {feat.desc}
                    </p>
                  </div>
                ))}
              </motion.div>
            </div>
          </section>

          {/* Section 6: Final CTA */}
          <section className="bg-[#18352D] text-white py-16 lg:py-24">
            <motion.div
              {...revealProps(0)}
              className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-6"
            >
              <h2
                className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white"
                style={{ textWrap: 'balance' }}
              >
                Make money the easy part of hanging out.
              </h2>
              <p className="text-base sm:text-lg text-[#E5EBE7]/85 max-w-xl mx-auto">
                Bring your group together. Split smarter. Enjoy more.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onGetStarted}
                  className="group inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-[#18352D] bg-[#FFFFFF] hover:bg-[#F7F9F7] rounded-lg transition-colors duration-200 whitespace-nowrap min-h-[46px]"
                >
                  <span>Create your first group</span>
                  <IconArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </button>
              </div>
            </motion.div>
          </section>
        </main>

        {/* Section 7: Footer */}
        <footer className="border-t border-[#E5EBE7] bg-[#FFFFFF] py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
            <div className="space-y-2">
              <BrandMark size="md" />
              <p className="text-xs text-[#68756E]">Smart Group Budgeting for Students.</p>
            </div>

            <nav
              aria-label="Footer navigation"
              className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-[#68756E]"
            >
              <button
                type="button"
                onClick={() => setLegalDoc('about')}
                className="hover:text-[#18352D] transition-colors duration-150"
              >
                About SplitSmart
              </button>
              <a href="#features" className="hover:text-[#18352D] transition-colors duration-150">
                Features
              </a>
              <button
                type="button"
                onClick={() => setLegalDoc('contact')}
                className="hover:text-[#18352D] transition-colors duration-150"
              >
                Contact
              </button>
              <button
                type="button"
                onClick={() => setLegalDoc('privacy')}
                className="hover:text-[#18352D] transition-colors duration-150"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => setLegalDoc('tos')}
                className="hover:text-[#18352D] transition-colors duration-150"
              >
                Terms of Service
              </button>
              <button
                type="button"
                onClick={() => setLegalDoc('team')}
                className="hover:text-[#18352D] transition-colors duration-150"
              >
                Team
              </button>
              <button
                type="button"
                onClick={onSignIn}
                className="hover:text-[#18352D] transition-colors duration-150 font-medium text-[#202B26]"
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={onGetStarted}
                className="text-[#137C58] hover:text-[#0F6648] hover:underline font-semibold transition-colors duration-150"
              >
                Create account
              </button>
            </nav>
          </div>
        </footer>

        <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />
      </div>
    </MotionConfig>
  );
}
