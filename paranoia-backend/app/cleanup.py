"""Run every minute: python -m app.cleanup. Never logs tokens or ciphertext."""
from datetime import datetime, timezone
from sqlalchemy import delete
from .database import SESSION_LOCAL
from .models import PasswordShare, Secret


def main():
    with SESSION_LOCAL() as db:
        result = db.execute(delete(PasswordShare).where(PasswordShare.expires_at <= datetime.now(timezone.utc)))
        # Legacy links are retired; remove their inaccessible ciphertext too.
        legacy = db.execute(delete(Secret))
        db.commit()
        print(f"Deleted {result.rowcount} expired shares and {legacy.rowcount} retired shares.")


if __name__ == "__main__":
    main()
