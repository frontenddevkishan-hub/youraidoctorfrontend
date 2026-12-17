import { NextRequest, NextResponse } from "next/server";
import {
  getLanguageForCountry,
  getEmergencyNumber,
  type SupportedLanguage,
} from "@/lib/i18n";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Checks whether an IP string is loopback, link-local, or RFC1918 private. */
export function isPrivateIp(ip: string): boolean {
  const s = (ip || "").trim().toLowerCase();
  if (!s) return true;
  if (s === "::1" || s === "localhost" || s.startsWith("fe80:") || s.startsWith("fc") || s.startsWith("fd")) {
    return true;
  }
  const clean = s.startsWith("::ffff:") ? s.slice(7) : s;
  const parts = clean.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => isNaN(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = parts;
  if (a === 127 || a === 10) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}

export async function GET(req: NextRequest) {
  const headerCountry =
    req.headers.get("x-vercel-ip-country") ||
    req.headers.get("cf-ipcountry") ||
    "";

  if (headerCountry && /^[A-Za-z]{2}$/.test(headerCountry.trim())) {
    const country = headerCountry.trim().toUpperCase();
    return NextResponse.json({
      country,
      language: getLanguageForCountry(country),
      emergencyNumber: getEmergencyNumber(country),
      source: "header",
    });
  }

  const acceptLang = req.headers.get("accept-language") || "";
  const regionMatch = acceptLang.match(/[a-z]{2}-([A-Z]{2})/);
  if (regionMatch) {
    const country = regionMatch[1].toUpperCase();
    return NextResponse.json({
      country,
      language: getLanguageForCountry(country),
      emergencyNumber: getEmergencyNumber(country),
      source: "default",
    });
  }

  const defaultCountry = "IN";
  const defaultLanguage: SupportedLanguage = getLanguageForCountry(defaultCountry);
  return NextResponse.json({
    country: defaultCountry,
    language: defaultLanguage,
    emergencyNumber: getEmergencyNumber(defaultCountry),
    source: "default",
  });
}
