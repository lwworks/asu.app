# Spec

## Pressure prediction

Fixed product behavior, not organization settings. Agents may adjust these with a stated reason.

- A measured consumption rate needs two readings at least 2 active minutes apart and is clamped to 3–40
  bar/min; otherwise the organization's assumed consumption applies.
- Invariants of the prediction are listed and tested in `apps/web/src/lib/pressure.ts` and
  `pressure.test.ts`.
