# 2. Opaque server-side sessions instead of JWTs

**Status:** accepted

**Decision.** A random token goes in an `httpOnly` cookie, and the database stores only its SHA-256 hash with the role, expiry and revocation time.

**Why.**
- Sessions can be revoked instantly (sign out, sign out everywhere, admin kills a session). A stateless JWT can't do that before it expires.
- The admin Security page can list active sessions.
- A leaked database can't be used to sign in.

**Cost.** One indexed lookup per authenticated request, which is negligible at this scale. Sessions only slide forward at most once every 5 minutes, to keep writes low.
