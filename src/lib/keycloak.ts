import Keycloak, { type KeycloakInitOptions } from "keycloak-js";

const KEYCLOAK_URL = process.env.NEXT_PUBLIC_KEYCLOAK_URL;
const KEYCLOAK_REALM = process.env.NEXT_PUBLIC_KEYCLOAK_REALM;
const KEYCLOAK_CLIENT_ID = process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID;

let keycloakInstance: Keycloak | null = null;
let initPromise: Promise<boolean> | null = null;

export function getKeycloak(): Keycloak {
  if (typeof window === "undefined") {
    throw new Error("Keycloak은 브라우저 환경에서만 사용할 수 있습니다.");
  }
  if (!KEYCLOAK_URL || !KEYCLOAK_REALM || !KEYCLOAK_CLIENT_ID) {
    throw new Error(
      "Keycloak 환경변수(NEXT_PUBLIC_KEYCLOAK_URL / REALM / CLIENT_ID)가 설정되지 않았습니다."
    );
  }
  if (!keycloakInstance) {
    keycloakInstance = new Keycloak({
      url: KEYCLOAK_URL,
      realm: KEYCLOAK_REALM,
      clientId: KEYCLOAK_CLIENT_ID,
    });
  }
  return keycloakInstance;
}

export function initKeycloak(
  overrides: Partial<KeycloakInitOptions> = {}
): Promise<boolean> {
  if (typeof window === "undefined") {
    return Promise.resolve(false);
  }
  if (initPromise) return initPromise;

  const kc = getKeycloak();
  const options: KeycloakInitOptions = {
    onLoad: "check-sso",
    pkceMethod: "S256",
    silentCheckSsoRedirectUri: `${window.location.origin}/silent-check-sso.html`,
    checkLoginIframe: false,
    ...overrides,
  };

  initPromise = kc.init(options).catch((error) => {
    initPromise = null;
    throw error;
  });
  return initPromise;
}

export function getToken(): string | undefined {
  if (typeof window === "undefined") return undefined;
  return keycloakInstance?.token;
}

export async function ensureFreshToken(minValidity = 30): Promise<string | undefined> {
  if (typeof window === "undefined") return undefined;
  const kc = keycloakInstance;
  if (!kc || !kc.authenticated) return undefined;
  try {
    await kc.updateToken(minValidity);
  } catch {
    await kc.login();
    return undefined;
  }
  return kc.token;
}

export function login(): Promise<void> {
  return getKeycloak().login();
}

export function logout(redirectUri?: string): Promise<void> {
  return getKeycloak().logout(redirectUri ? { redirectUri } : undefined);
}

export function resetKeycloakForTest(): void {
  keycloakInstance = null;
  initPromise = null;
}
