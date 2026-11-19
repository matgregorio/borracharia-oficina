/**
 * Test-only synthetic PKCS#12 (.pfx) fixtures for automated E2E tests of the
 * fiscal module (A1 digital certificate upload and validation).
 *
 * These certificates are self-signed dummy certificates (RSA 2048) generated
 * exclusively for automated tests against FakeFiscalProvider — never real keys.
 */

export const TEST_CERT_PASSWORD = 'TesteFiscal@123';

// Synthetic self-signed test-only PKCS#12 (CN=Oficina Teste Homologacao, +20y)
const VALID_TEST_PFX_BASE64 =
  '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' +
  '1gfkr0HEEGaMSgICB9A=';

// Synthetic self-signed test-only PKCS#12 expired in 2021 (CN=Oficina Certificado Expirado)
const EXPIRED_TEST_PFX_BASE64 =
  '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' +
  'w64XEdWAng3tHaBcWeXcAYREAgIH0A==';

export interface PlaywrightUploadFilePayload {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

export function getValidTestPfxBuffer(): Buffer {
  return Buffer.from(VALID_TEST_PFX_BASE64, 'base64');
}

export function getExpiredTestPfxBuffer(): Buffer {
  return Buffer.from(EXPIRED_TEST_PFX_BASE64, 'base64');
}

export function getInvalidPfxBuffer(): Buffer {
  return Buffer.from('NOT-A-VALID-PKCS12-CERTIFICATE-PAYLOAD', 'utf-8');
}

export function buildPfxUploadPayload(
  filename = 'certificado-teste-a1.pfx',
  buffer: Buffer = getValidTestPfxBuffer(),
  mimeType = 'application/x-pkcs12'
): PlaywrightUploadFilePayload {
  return {
    name: filename,
    mimeType,
    buffer,
  };
}
