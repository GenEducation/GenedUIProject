"use client";

import { useEffect, useRef } from "react";

/**
 * The first field flagged invalid, in page order. Inputs and selects carry aria-invalid; chip groups mark their
 * fieldset with data-invalid (see ChipGroup), so focus lands on the group's first chip.
 */
const FIRST_INVALID = '[aria-invalid="true"], fieldset[data-invalid] input';

/**
 * Moves keyboard focus to the first invalid field after a failed submit, so keyboard and screen-reader users land
 * on the problem instead of staying on the submit button.
 *
 *   const { formRef, focusFirstError } = useFirstErrorFocus();
 *   ...setErrors(e); if (hasErrors) focusFirstError();
 *
 * Focus happens after the render that shows the errors (aria-invalid is only in the DOM then).
 */
export function useFirstErrorFocus<T extends HTMLElement = HTMLFormElement>() {
  const formRef = useRef<T>(null);
  const pending = useRef(false);

  useEffect(() => {
    if (!pending.current) return;
    pending.current = false;
    formRef.current?.querySelector<HTMLElement>(FIRST_INVALID)?.focus();
  });

  return {
    formRef,
    focusFirstError: () => {
      pending.current = true;
    },
  };
}
