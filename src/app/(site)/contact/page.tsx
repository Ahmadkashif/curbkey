import type { Metadata } from "next";
import { ContactForm } from "@/client/contact";
export const metadata: Metadata = { title: "Contact", description: "Write to Curbkey about your meters, a file it can't read or your account." };
export default function Page() { return <div className="contact"><div><h1>Write to us</h1><h2>A file we can&apos;t read</h2><p>Tell us the name of your meter program and send the headings of the file. Two rows with made-up numbers are enough.</p><h2>A warning that was wrong</h2><p>Tell us what the reason turned out to be. That helps us more than anything else.</p><h2>Please leave out customers</h2><p>No names, addresses or meter numbers.</p></div><ContactForm /></div>; }
