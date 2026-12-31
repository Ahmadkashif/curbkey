// DRAFT: a lawyer must review this page before launch. Tracked in STATUS.md.
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Terms", description: "The agreement for using Curbkey, in plain words." };
export default function Page() { return <div className="ruled"><h1>Terms</h1><p className="lead">By using Curbkey you agree to these terms.</p>
  <h2>What it is</h2><p>A tool that reads water meter files and shows where water has not stopped. It is no leak detector, no emergency alarm and no billing system. It can miss running water, and it can list a home that has a good reason for it.</p>
  <h2>What you do</h2><p>Add only data that your water department may use. Check a warning before you send it. Email and text only people who may be contacted that way, and stop when they ask. Use hourly readings to answer a customer or run the water system, and not to find out who is home.</p>
  <h2>Leak credits</h2><p>We do the sum with the rates and the policy you type in. A person in your office decides, and your billing system stays the record.</p>
  <h2>Your data</h2><p>It stays yours. You let us store it and show it to the people you choose.</p>
  <h2>Paying</h2><p>Plans are paid a month ahead and renew until you cancel. Cancel at any time and keep the plan until the month ends. We tell you before a price changes.</p>
  <h2>Ending</h2><p>You can delete your account at any time. We may close an account that breaks the law or puts people at risk, and will give you time to take your data out where we can.</p>
  <h2>Limits</h2><p>We work to keep the service right and running, but can&apos;t promise it will never be wrong or unavailable. Where the law allows, our responsibility is limited to what you paid us in the past year.</p></div>; }
