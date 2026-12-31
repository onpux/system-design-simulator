export type FindingPillar = 'seguridad' | 'apariencia' | 'criterio';

export type FindingSeverity = 'critica' | 'alta' | 'media' | 'sugerencia';

export type VerdictType = 'replantear' | 'ajustar' | 'listo';

export type StrictnessType = 'strict' | 'balanced' | 'mentor';

export type ReviewStatus = 'Por corregir' | 'En segunda ronda' | 'Lista para merge';

export type ActiveView = 'audit' | 'examples' | 'history';

export interface CritiqueFinding {
  pillar: FindingPillar;
  severity: FindingSeverity;
  title: string;
  issue: string;
  recommendation: string;
  diplomaTakeaway: string;
}

export interface CritiqueResult {
  title: string;
  verdict: VerdictType;
  verdictSummary: string;
  whatWorks: string[];
  findings: CritiqueFinding[];
  removeOrAvoid: string[];
  diplomaDefenseNotes: string[];
  githubFollowUpPrompt: string;
  verificationChecklist: string[];
}

export interface CritiqueInput {
  repoOrProject: string;
  diplomaContext: string;
  strictness: StrictnessType;
  pillars: FindingPillar[];
  currentConcern: string;
  githubProposal: string;
  previousVerdict?: string;
}

export interface SavedCritique {
  id: string;
  round: number;
  createdAt: string;
  updatedAt: string;
  status: ReviewStatus;
  input: CritiqueInput;
  result: CritiqueResult;
}

export interface CritiqueExample {
  id: string;
  focus: 'Seguridad' | 'Apariencia' | 'Criterio' | 'Integral';
  title: string;
  summary: string;
  repoOrProject: string;
  diplomaContext: string;
  strictness: StrictnessType;
  pillars: FindingPillar[];
  currentConcern: string;
  githubProposal: string;
}

export const PILLAR_OPTIONS: { value: FindingPillar; label: string; description: string }[] = [
  {
    value: 'seguridad',
    label: 'Seguridad',
    description: 'XSS, secrets, enlaces, CSP, dependencias y validación.',
  },
  {
    value: 'apariencia',
    label: 'Apariencia',
    description: 'Jerarquía visual, contraste, móvil y evitar clichés genéricos.',
  },
  {
    value: 'criterio',
    label: 'Criterio',
    description: 'Evidencia técnica real, arquitectura clara y defensa del diploma.',
  },
];

export const STRICTNESS_OPTIONS: { value: StrictnessType; label: string }[] = [
  { value: 'strict', label: 'Estricto' },
  { value: 'balanced', label: 'Equilibrado' },
  { value: 'mentor', label: 'Mentor' },
];

export const REVIEW_STATUS_OPTIONS: ReviewStatus[] = [
  'Por corregir',
  'En segunda ronda',
  'Lista para merge',
];

export const VERDICT_META: Record<VerdictType, { label: string; toneClass: string }> = {
  replantear: {
    label: 'Replantear antes de implementar',
    toneClass: 'text-[#991B1B] bg-[#FEE2E2] border-[#FECACA]',
  },
  ajustar: {
    label: 'Ajustar antes de implementar',
    toneClass: 'text-[#92400E] bg-[#FEF3C7] border-[#FDE68A]',
  },
  listo: {
    label: 'Sólido para implementar',
    toneClass: 'text-[#166534] bg-[#DCFCE7] border-[#BBF7D0]',
  },
};

export const SEVERITY_META: Record<FindingSeverity, { label: string; textClass: string }> = {
  critica: { label: 'Crítica', textClass: 'text-[#991B1B] font-semibold' },
  alta: { label: 'Alta', textClass: 'text-[#B45309] font-semibold' },
  media: { label: 'Media', textClass: 'text-[#1E40AF] font-medium' },
  sugerencia: { label: 'Sugerencia', textClass: 'text-[#475569] font-medium' },
};

export const PILLAR_LABEL: Record<FindingPillar, string> = {
  seguridad: 'Seguridad',
  apariencia: 'Apariencia',
  criterio: 'Criterio',
};
