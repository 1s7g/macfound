"use client";

import { useActionState } from "react";

import { Button, Input } from "@/components/ui";
import { updateName, type NameState } from "./actions";

const initialState: NameState = {};

/** The name other students see. `maxLength` comes from the server-side rule. */
export function NameForm({ name, maxLength }: { name: string; maxLength: number }) {
  const [state, formAction, pending] = useActionState(updateName, initialState);

  return (
    <form action={formAction} className="px-4 py-3.5">
      <div className="flex gap-2">
        <Input
          name="name"
          aria-label="Your name"
          aria-describedby="name-hint"
          required
          maxLength={maxLength}
          autoComplete="off"
          defaultValue={state.value ?? name}
          invalid={Boolean(state.error)}
          className="min-w-0 flex-1"
        />
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
      <p
        id="name-hint"
        role={state.error ? "alert" : "status"}
        className={`mt-2 text-xs leading-relaxed ${state.error ? "text-danger" : state.ok ? "text-success" : "text-subtle"}`}
      >
        {state.error ??
          (state.ok ? "Saved." : "This is what other students see. Your email stays private.")}
      </p>
    </form>
  );
}
