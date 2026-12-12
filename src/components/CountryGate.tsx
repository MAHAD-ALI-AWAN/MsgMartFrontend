"use client";

// Learns the country list at start, and starts the pages over when the country changes, so every price and phone hint follows it.
import { Fragment, useEffect } from "react";
import { refreshCountries, useCountry } from "@/lib/country";

export function CountryGate({ children }: { children: React.ReactNode }) {
  const country = useCountry();
  useEffect(() => {
    void refreshCountries();
  }, []);
  return <Fragment key={country.code}>{children}</Fragment>;
}
