"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { updateSchoolProfileAction } from "./actions";

interface Profile { id: number; name: string; nameBn: string | null; address: string | null; phone: string | null; email: string | null; website: string | null; eiin: string | null; establishedYear: number | null; motto: string | null; }

export function SchoolProfileForm({ profile }: { profile: Profile | null }) {
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState({
    name: profile?.name ?? "", nameBn: profile?.nameBn ?? "", address: profile?.address ?? "",
    phone: profile?.phone ?? "", email: profile?.email ?? "", website: profile?.website ?? "",
    eiin: profile?.eiin ?? "", establishedYear: profile?.establishedYear?.toString() ?? "", motto: profile?.motto ?? "",
  });

  function submit() {
    startTransition(async () => {
      const r = await updateSchoolProfileAction({ ...form, establishedYear: form.establishedYear ? Number(form.establishedYear) : null });
      if (r.ok) toast.success("Profile updated");
      else toast.error(r.message);
    });
  }

  return (
    <div className="max-w-xl space-y-4">
      <div><Label htmlFor="name">School name</Label><Input id="name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></div>
      <div><Label htmlFor="nameBn">Name (Bangla)</Label><Input id="nameBn" value={form.nameBn} onChange={(e) => setForm((f) => ({ ...f, nameBn: e.target.value }))} /></div>
      <div><Label htmlFor="address">Address</Label><Textarea id="address" value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} rows={2} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label htmlFor="phone">Phone</Label><Input id="phone" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} /></div>
        <div><Label htmlFor="email">Email</Label><Input id="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} /></div>
      </div>
      <div><Label htmlFor="website">Website</Label><Input id="website" value={form.website} onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label htmlFor="eiin">EIIN</Label><Input id="eiin" value={form.eiin} onChange={(e) => setForm((f) => ({ ...f, eiin: e.target.value }))} /></div>
        <div><Label htmlFor="year">Established year</Label><Input id="year" type="number" value={form.establishedYear} onChange={(e) => setForm((f) => ({ ...f, establishedYear: e.target.value }))} /></div>
      </div>
      <div><Label htmlFor="motto">Motto</Label><Input id="motto" value={form.motto} onChange={(e) => setForm((f) => ({ ...f, motto: e.target.value }))} /></div>
      <Button onClick={submit} disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Save</Button>
    </div>
  );
}
