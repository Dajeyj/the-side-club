import { startTransition, type FormEvent } from "react";

/** Soumet sans la remise à zéro automatique de React 19 : la saisie reste en place si l'action renvoie une erreur. */
export const submitWith = (dispatch: (f: FormData) => void) => (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  const f = new FormData(e.currentTarget);
  startTransition(() => dispatch(f));
};
