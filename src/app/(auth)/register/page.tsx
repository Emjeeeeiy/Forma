import type { Metadata } from "next";

import { ConfigNotice } from "@/components/auth/config-notice";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <>
      <ConfigNotice />
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Create your Forma account</CardTitle>
          <CardDescription>Your workouts, programs and progress — privately yours.</CardDescription>
        </CardHeader>
        <CardContent>
          <RegisterForm />
        </CardContent>
      </Card>
    </>
  );
}
