'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';

export type Lang = 'en' | 'pt';

const STORAGE_KEY = 'simulait_lang';

/** Dicionário de traduções. Inglês é o idioma padrão. */
const dict = {
  en: {
    'app.tagline': 'AI-generated quizzes from your study material',
    // auth
    'auth.signinTitle': 'Sign in to your account',
    'auth.signupTitle': 'Create your account',
    'auth.name': 'Name (optional)',
    'auth.email': 'Email',
    'auth.password': 'Password (min. 8 characters)',
    'auth.signin': 'Sign in',
    'auth.signup': 'Sign up',
    'auth.toSignup': "Don't have an account? Sign up",
    'auth.toSignin': 'Already have an account? Sign in',
    'auth.wait': 'Please wait…',
    'auth.error': 'Authentication failed',
    'auth.signout': 'Sign out',
    // exams list
    'exams.new': 'New quiz',
    'exams.uploadHint': 'Upload a PDF, DOCX or TXT with your study material.',
    'exams.document': 'Document',
    'exams.questions': 'Questions',
    'exams.difficulty': 'Difficulty',
    'exams.easy': 'Easy',
    'exams.medium': 'Medium',
    'exams.hard': 'Hard',
    'exams.generate': 'Generate quiz',
    'exams.sending': 'Sending…',
    'exams.yours': 'Your quizzes',
    'exams.empty': 'No quizzes yet.',
    'exams.questionsShort': 'questions',
    'exams.delete': 'Delete',
    'exams.deleteConfirm': 'Delete this quiz? This cannot be undone.',
    'exams.score': 'Score',
    'exams.notTaken': 'Not taken',
    // stats
    'stats.title': 'Average',
    'stats.subtitle': 'Last {n} quizzes',
    'stats.empty': 'Take a quiz to see your average.',
    // status
    'status.queued': 'Queued',
    'status.processing': 'Generating…',
    'status.ready': 'Ready',
    'status.failed': 'Generation failed',
    // exam taking
    'take.back': 'My quizzes',
    'take.result': 'Your result',
    'take.correctOf': '{c} of {t} correct',
    'take.answerKey': 'Answer key',
    'take.answered': '{a}/{t} answered',
    'take.finish': 'Finish and grade',
    'take.grading': 'Grading…',
    'take.loading': 'Loading…',
    'common.back': 'Back',
  },
  pt: {
    'app.tagline': 'Simulados gerados por IA a partir do seu material de estudo',
    'auth.signinTitle': 'Entre na sua conta',
    'auth.signupTitle': 'Crie sua conta',
    'auth.name': 'Nome (opcional)',
    'auth.email': 'E-mail',
    'auth.password': 'Senha (mín. 8 caracteres)',
    'auth.signin': 'Entrar',
    'auth.signup': 'Cadastrar',
    'auth.toSignup': 'Não tem conta? Cadastre-se',
    'auth.toSignin': 'Já tem conta? Entrar',
    'auth.wait': 'Aguarde…',
    'auth.error': 'Falha na autenticação',
    'auth.signout': 'Sair',
    'exams.new': 'Novo simulado',
    'exams.uploadHint': 'Envie um PDF, DOCX ou TXT com seu material de estudo.',
    'exams.document': 'Documento',
    'exams.questions': 'Questões',
    'exams.difficulty': 'Dificuldade',
    'exams.easy': 'Fácil',
    'exams.medium': 'Médio',
    'exams.hard': 'Difícil',
    'exams.generate': 'Gerar simulado',
    'exams.sending': 'Enviando…',
    'exams.yours': 'Seus simulados',
    'exams.empty': 'Nenhum simulado ainda.',
    'exams.questionsShort': 'questões',
    'exams.delete': 'Excluir',
    'exams.deleteConfirm': 'Excluir este simulado? Não dá para desfazer.',
    'exams.score': 'Nota',
    'exams.notTaken': 'Não feito',
    'stats.title': 'Média',
    'stats.subtitle': 'Últimos {n} simulados',
    'stats.empty': 'Faça um simulado para ver sua média.',
    'status.queued': 'Na fila',
    'status.processing': 'Gerando…',
    'status.ready': 'Pronto',
    'status.failed': 'Falha na geração',
    'take.back': 'Meus simulados',
    'take.result': 'Seu resultado',
    'take.correctOf': '{c} de {t} corretas',
    'take.answerKey': 'Gabarito',
    'take.answered': '{a}/{t} respondidas',
    'take.finish': 'Finalizar e corrigir',
    'take.grading': 'Corrigindo…',
    'take.loading': 'Carregando…',
    'common.back': 'Voltar',
  },
} as const;

export type TKey = keyof (typeof dict)['en'];

type Vars = Record<string, string | number>;

interface I18nContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: TKey, vars?: Vars) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'en',
  setLang: () => {},
  t: (key) => key,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en');

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'pt' || saved === 'en') setLangState(saved);
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    localStorage.setItem(STORAGE_KEY, l);
    document.documentElement.lang = l === 'pt' ? 'pt-BR' : 'en';
  }, []);

  const t = useCallback(
    (key: TKey, vars?: Vars) => {
      let str: string = dict[lang][key] ?? dict.en[key] ?? key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          str = str.replace(`{${k}}`, String(v));
        }
      }
      return str;
    },
    [lang],
  );

  return (
    <I18nContext.Provider value={{ lang, setLang, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export const useI18n = () => useContext(I18nContext);

/** Botão compacto de troca de idioma EN/PT. */
export function LanguageSwitcher() {
  const { lang, setLang } = useI18n();
  return (
    <div className="inline-flex overflow-hidden rounded-lg border border-slate-300 text-xs">
      {(['en', 'pt'] as const).map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          className={`px-2.5 py-1 font-medium transition ${
            lang === l
              ? 'bg-brand-600 text-white'
              : 'bg-white text-slate-500 hover:bg-slate-50'
          }`}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
