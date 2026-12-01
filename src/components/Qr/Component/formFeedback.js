// Affichage des erreurs du formulaire Digital Trace : les champs requis vides ne
// s'affichent en rouge qu'après une tentative de passer à l'étape suivante.
import { createContext, useContext } from 'react';

export const FormFeedbackContext = createContext({ showErrors: false, setShowErrors: () => {} });
export const useFormFeedback = () => useContext(FormFeedbackContext);

export const fieldBase =
  'block w-full min-h-[44px] rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 shadow-sm transition-colors ' +
  'placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600';
export const fieldTone = ({ readOnly, invalid }) =>
  readOnly ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-600'
  : invalid ? 'border-red-400 bg-red-50/40'
  : 'border-slate-300 bg-white hover:border-slate-400';
