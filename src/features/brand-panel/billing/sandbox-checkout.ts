/**
 * The checkout window used while Razorpay keys are not set (the server reports `sandbox: true` on the
 * order). It stands in for Razorpay Checkout: the same order is confirmed through the same verify
 * call, so everything after paying (credits, plan, history, invoice) runs for real. No money moves.
 *
 * Plain DOM rather than React so the purchase helpers keep one promise-based shape for both paths.
 */

const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

export function openSandboxCheckout(input: { amount: number; title: string; detail: string }): Promise<boolean> {
  return new Promise((resolve) => {
    const previous = document.activeElement as HTMLElement | null;
    const overlay = document.createElement("div");
    overlay.setAttribute("style", "position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(5,4,14,.72);backdrop-filter:blur(4px)");

    const box = document.createElement("div");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-labelledby", "tf-sandbox-title");
    box.setAttribute("style", "width:100%;max-width:400px;border-radius:20px;border:1px solid rgba(255,255,255,.12);background:#14122a;color:#f2f1fa;padding:24px;font:400 14px/1.5 system-ui,-apple-system,'Segoe UI',sans-serif;box-shadow:0 24px 60px rgba(0,0,0,.5)");

    const tag = document.createElement("p");
    tag.textContent = "Test checkout";
    tag.setAttribute("style", "margin:0 0 10px;display:inline-block;border-radius:999px;background:rgba(240,195,106,.15);color:#f0c36a;padding:3px 10px;font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase");

    const title = document.createElement("h2");
    title.id = "tf-sandbox-title";
    title.textContent = input.title;
    title.setAttribute("style", "margin:0 0 4px;font-size:18px;font-weight:600");

    const detail = document.createElement("p");
    detail.textContent = input.detail;
    detail.setAttribute("style", "margin:0 0 16px;color:#a8a5c6");

    const amount = document.createElement("p");
    amount.textContent = rupees(input.amount);
    amount.setAttribute("style", "margin:0 0 16px;font-size:30px;font-weight:600;font-variant-numeric:tabular-nums");

    const note = document.createElement("p");
    note.textContent = "Online payments aren’t connected yet. Paying here is a test: no money moves, and what you buy is added to your account straight away.";
    note.setAttribute("style", "margin:0 0 20px;border-radius:12px;background:rgba(255,255,255,.05);padding:10px 12px;color:#c9c6e2;font-size:13px");

    const row = document.createElement("div");
    row.setAttribute("style", "display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap");
    const button = (label: string, primary: boolean) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.setAttribute(
        "style",
        `height:44px;padding:0 20px;border-radius:999px;cursor:pointer;font:500 14px system-ui,sans-serif;${primary ? "border:0;background:#6645eb;color:#fff" : "border:1px solid rgba(255,255,255,.18);background:transparent;color:#f2f1fa"}`,
      );
      return b;
    };
    const cancel = button("Cancel", false);
    const pay = button(`Pay ${rupees(input.amount)} (test)`, true);
    row.append(cancel, pay);
    box.append(tag, title, detail, amount, note, row);
    overlay.append(box);

    const done = (paid: boolean) => {
      document.removeEventListener("keydown", onKey, true);
      overlay.remove();
      previous?.focus?.();
      resolve(paid);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        done(false);
      } else if (e.key === "Tab") {
        // Keep focus inside the two buttons.
        e.preventDefault();
        (document.activeElement === pay ? cancel : pay).focus();
      }
    };
    cancel.onclick = () => done(false);
    pay.onclick = () => done(true);
    overlay.onclick = (e) => {
      if (e.target === overlay) done(false);
    };
    document.addEventListener("keydown", onKey, true);
    document.body.append(overlay);
    pay.focus();
  });
}
