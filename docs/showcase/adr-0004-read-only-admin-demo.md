# 4. Read-only admin demo with isolated sample data

**Status:** accepted

**Context.** Interviewers need to see the admin side without credentials, and must never see real student data or be able to change anything.

**Decision.** A `demo` role that every admin read endpoint accepts and every admin write endpoint rejects with 403. Rows carry `is_demo`, and demo sessions only ever query demo rows.

**Consequences.**
- The admin side can be shown publicly and safely, and tests prove both properties.
- Every new admin endpoint must use `admin_reader` or `admin_writer` and filter by `is_demo`.
