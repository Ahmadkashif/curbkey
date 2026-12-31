import type { Metadata } from "next";
import Image from "next/image";
import after from "../../../../public/shots/after.webp";
import columns from "../../../../public/shots/columns.webp";
import credit from "../../../../public/shots/credit.webp";
import one from "../../../../public/shots/one.webp";
import { Start } from "@/client/start";
export const metadata: Metadata = { title: "How it works", description: "Add the file from your meter program, get the homes where water has not stopped, send letters, see where it stopped, and work out leak credits." };
const STEPS = [
  { t: "Bring the file you already have", p: "Any meter program can export a CSV or Excel file with a meter number, a time and a number. You choose the columns and the unit once. If the unit looks wrong, because homes would use a bathtub a day or a swimming pool, we stop and ask. Later your office computer can send the file each night.", img: columns, alt: "The columns of a file being matched, with the first rows shown in gallons." },
  { t: "Read a short list", p: "A home is listed when its register never stood still long enough for two days, or five days for a very small flow. We learn how long each home's register normally stands still. That is how a meter that counts in tens can still say something." },
  { t: "Look at one home", p: "You see since when, how much, and what it costs at your own rates. Is there a softener or a pool? Set the meter aside until a day you choose.", img: one, alt: "One meter: water has not stopped since a named day, with gallons and cost so far." },
  { t: "Send the letters", p: "Print them, email them, or take the file of texts to your texting service. The words are yours to change. We refuse only two kinds: that somebody has a leak, and that nobody is home." },
  { t: "See where it stopped", p: "After newer readings, the page counts the homes where water stopped after your warning. It can't say that your letter was the reason, so it doesn't.", img: after, alt: "A panel that says at how many of the warned homes the water stopped." },
  { t: "Settle the leak credit", p: "A customer brings the plumber's receipt and asks for money off. You type in your town's policy once. The worksheet shows every line of the sum, and an owner in your office approves or declines it.", img: credit, alt: "A leak credit worksheet with normal use, extra gallons and the credit." },
];
export default function Page() { return <div className="how"><h1>From a file of numbers to a letter in the mail</h1><ol className="path">{STEPS.map((s) => <li key={s.t} data-pic={s.img ? true : undefined}><div><h2>{s.t}</h2><p>{s.p}</p></div>{s.img && <Image src={s.img} alt={s.alt} sizes="(min-width: 60rem) 42rem, 88vw" />}</li>)}</ol><div className="cant"><h2>What it doesn&apos;t do</h2><ul><li>With one reading a month, it can only say that use is well above this home&apos;s normal.</li><li>It doesn&apos;t send texts itself. It makes the file for your texting service.</li><li>It doesn&apos;t change bills. You enter an approved credit in your billing system.</li><li>It doesn&apos;t find leaks in the town&apos;s own pipes.</li></ul></div><p className="go"><Start /></p></div>; }
