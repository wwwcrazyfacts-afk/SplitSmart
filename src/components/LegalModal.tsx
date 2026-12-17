import { useState } from 'react';
import { IconClose, IconInstagram, IconLinkedIn } from './Icons';

export type LegalDocType = 'about' | 'contact' | 'tos' | 'privacy' | 'team';

interface LegalModalProps {
  docType: LegalDocType | null;
  onClose: () => void;
}

const TITLES: Record<LegalDocType, string> = {
  about: 'About SplitSmart',
  contact: 'Contact SplitSmart',
  tos: 'Terms of Service',
  privacy: 'Privacy Policy',
  team: 'Team',
};

const TEAM_MEMBERS: Array<{
  name: string;
  photo: string;
  objectPosition: string;
  linkedin?: string;
  instagram: string;
}> = [
  {
    name: 'Saunak Mondal',
    photo: '/assets/aistudio/me_09fbe81e.jpeg',
    objectPosition: '50% 35%',
    linkedin:
      'https://www.linkedin.com/in/saunak-mondal-995075434?utm_source=share_via&utm_content=profile&utm_medium=member_android',
    instagram: 'https://www.instagram.com/iam_saunak._?avpt=MWpldHA1aWpzOXFjOQ==',
  },
  {
    name: 'Soumyadip Nandi',
    photo: '/assets/aistudio/WhatsApp_Image_2026-12-17_at_21.03.22_soumyadip_b2b534a6.jpeg',
    objectPosition: '50% 10%',
    linkedin:
      'https://www.linkedin.com/in/soumyachemeng?utm_source=share_via&utm_content=profile&utm_medium=member_android',
    instagram: 'https://www.instagram.com/soumya_dip0710?evlk=MWl6OTUzNzk5amF5bg==',
  },
  {
    name: 'Sujay Roy',
    photo: '/assets/aistudio/WhatsApp_Image_2026-12-17_at_20.55.55_sujoy_638e86f9.jpeg',
    objectPosition: '50% 8%',
    linkedin:
      'https://www.linkedin.com/in/sujay-roy-27b911428?utm_source=share_via&utm_content=profile&utm_medium=member_android',
    instagram: 'https://www.instagram.com/sujay.5733?fqnt=MXV2YmRqdmZzbTdrOA==',
  },
  {
    name: 'Srijan Ghosh',
    photo: '/assets/aistudio/WhatsApp_Image_2026-12-17_at_21.10.30_srijan_8f89b2bc.jpeg',
    objectPosition: '50% 8%',
    instagram: 'https://www.instagram.com/srijan_2689?hvrq=MW5rZzhodzl1ZGRjOA==',
  },
];

export function LegalModal({ docType, onClose }: LegalModalProps) {
  const [brokenPhotos, setBrokenPhotos] = useState<Record<string, boolean>>({});

  if (!docType) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18352D]/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6 my-8 space-y-4 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#E5EBE7]">
          <h3 id="legal-modal-title" className="text-base font-semibold text-[#18352D]">
            {TITLES[docType]}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 text-[#68756E] hover:text-[#18352D] rounded-md"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto pr-1 text-sm text-[#68756E] space-y-3 leading-relaxed">
          {docType === 'about' && (
            <>
              <p>
                SplitSmart is a student-focused group budgeting and expense management platform
                designed for hostel roommates, college friend circles, study trips, and academic
                project teams.
              </p>
              <p>
                Every split is calculated to the exact cent so individual shares always add up
                cleanly to the original bill. SplitSmart records shared expenses and calculates
                minimum settlement transfers without connecting to bank accounts or initiating live
                fund transfers.
              </p>
            </>
          )}

          {docType === 'contact' && (
            <>
              <p>
                Questions about group setup, ledger reconciliation, or data exports can be reviewed
                from your account Settings tab or summarized below.
              </p>
              <div className="p-4 bg-[#F0F4F1] border border-[#E5EBE7] rounded-lg space-y-1.5 text-xs">
                <div>
                  <span className="text-[#68756E]">Platform:</span>{' '}
                  <span className="font-medium text-[#18352D]">
                    SplitSmart Student Expense & Budget Ledger
                  </span>
                </div>
                <div>
                  <span className="text-[#68756E]">Account Help:</span>{' '}
                  <span className="font-medium text-[#18352D]">
                    Password resets and profile preferences are available under Profile & Settings.
                  </span>
                </div>
              </div>
            </>
          )}

          {docType === 'tos' && (
            <>
              <p className="text-xs font-mono text-[#68756E]">Effective Date: December 2026</p>
              <div>
                <h4 className="font-semibold text-[#18352D] text-xs mb-1">
                  1. Purpose and Scope
                </h4>
                <p className="text-xs leading-relaxed">
                  SplitSmart provides shared expense tracking, bill-splitting calculations, budget
                  threshold monitoring, and settlement calculation tools for personal and student
                  group coordination.
                </p>
              </div>
              <div>
                <h4 className="font-semibold text-[#18352D] text-xs mb-1">
                  2. No Payment Execution
                </h4>
                <p className="text-xs leading-relaxed">
                  SplitSmart is a calculation and ledger tool only. It does not hold funds, act as
                  a bank or payment aggregator, or initiate UPI, card, or bank transfers. Marking a
                  settlement as paid records a user-confirmed offline transaction only.
                </p>
              </div>
              <div>
                <h4 className="font-semibold text-[#18352D] text-xs mb-1">
                  3. Account Responsibility
                </h4>
                <p className="text-xs leading-relaxed">
                  You are responsible for verifying group entries, split percentages, and settlement
                  confirmations recorded under your verified account.
                </p>
              </div>
            </>
          )}

          {docType === 'privacy' && (
            <>
              <p className="text-xs font-mono text-[#68756E]">Effective Date: December 2026</p>
              <div>
                <h4 className="font-semibold text-[#18352D] text-xs mb-1">
                  1. Information Collected
                </h4>
                <p className="text-xs leading-relaxed">
                  When you sign in, SplitSmart stores your display name, email address, university
                  preference, currency setting, and the groups, expenses, and settlement records
                  you create in your account.
                </p>
              </div>
              <div>
                <h4 className="font-semibold text-[#18352D] text-xs mb-1">
                  2. Financial Data Isolation
                </h4>
                <p className="text-xs leading-relaxed">
                  SplitSmart never requests or stores bank account numbers, UPI PINs, or payment
                  card credentials. Uploaded receipt images stay local to your browser session or
                  store filename metadata only.
                </p>
              </div>
              <div>
                <h4 className="font-semibold text-[#18352D] text-xs mb-1">
                  3. Access Control and Deletion
                </h4>
                <p className="text-xs leading-relaxed">
                  Access to each group is restricted to verified members belonging to that group.
                  You may edit or delete your groups and expenses at any time, or export your data
                  as CSV.
                </p>
              </div>
            </>
          )}
          {docType === 'team' && (
            <div className="space-y-4">
              <p className="text-xs text-[#68756E]">
                Connect with the team behind SplitSmart.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {TEAM_MEMBERS.map((member) => {
                  const initials = member.name
                    .split(' ')
                    .map((p) => p[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase();
                  return (
                    <div
                      key={member.name}
                      className="p-5 rounded-xl bg-[#F7F9F7] border border-[#E5EBE7] flex flex-col items-center text-center"
                    >
                      <div className="w-24 h-24 rounded-full overflow-hidden border border-[#E5EBE7] bg-[#FFFFFF] shrink-0 flex items-center justify-center">
                        {!brokenPhotos[member.name] ? (
                          <img
                            src={member.photo}
                            alt={member.name}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenPhotos((prev) => ({ ...prev, [member.name]: true }))
                            }
                            style={{ objectPosition: member.objectPosition }}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-base font-semibold text-[#18352D]">{initials}</span>
                        )}
                      </div>
                      <div className="mt-3 text-sm font-semibold text-[#18352D]">{member.name}</div>
                      <div className="mt-2.5 flex items-center justify-center gap-2">
                        {member.linkedin && (
                          <a
                            href={member.linkedin}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`${member.name} LinkedIn profile`}
                            title="LinkedIn"
                            className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#FFFFFF] border border-[#E5EBE7] text-[#0A66C2] hover:border-[#0A66C2]/50 hover:bg-[#F0F4F1] transition-colors duration-150"
                          >
                            <IconLinkedIn className="w-4 h-4" />
                          </a>
                        )}
                        <a
                          href={member.instagram}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`${member.name} Instagram profile`}
                          title="Instagram"
                          className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#FFFFFF] border border-[#E5EBE7] text-[#C13584] hover:border-[#C13584]/50 hover:bg-[#F0F4F1] transition-colors duration-150"
                        >
                          <IconInstagram className="w-4 h-4" />
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end pt-3 border-t border-[#E5EBE7]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-[#FFFFFF] bg-[#137C58] hover:bg-[#0F6648] rounded-lg"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
