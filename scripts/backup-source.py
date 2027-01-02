"""Archive only the committed source tree and test every restored file."""
import hashlib
from pathlib import Path
import subprocess
import sys
import tarfile
import tempfile


def git(*args):
    return subprocess.check_output(["git", *args])


def backup(destination):
    revision = git("rev-parse", "HEAD").decode().strip()
    files = {}
    for entry in git("ls-tree", "-rz", revision).split(b"\0"):
        if not entry:
            continue
        meta, name = entry.split(b"\t", 1)
        mode, kind, oid = meta.decode().split()
        path = Path(name.decode())
        if (kind != "blob" or mode not in {"100644", "100755"} or
                path.is_absolute() or ".." in path.parts or
                set(path.parts) & {".tmp_downloads", ".vercel", ".aws", ".next", "node_modules", "bin"} or
                (path.name.startswith(".env") and path.name != ".env.example") or
                path.suffix.lower() in {".pem", ".key", ".db", ".sqlite"} or
                path.name in {"cookies.txt", "id_rsa", "id_ed25519"}):
            raise ValueError("Unexpected path in source backup: " + str(path))
        files[str(path)] = (mode, oid)
    destination.mkdir(parents=True, exist_ok=False)
    archive = destination / ("downly-" + revision + ".tar.gz")
    subprocess.run(["git", "archive", "--format=tar.gz", "-o", str(archive), revision], check=True)
    with tempfile.TemporaryDirectory() as folder, tarfile.open(archive) as tar:
        members = [m for m in tar if not m.isdir()]
        if (len(members) != len(files) or any(not m.isfile() for m in members)
                or {m.name for m in members} != files.keys()):
            raise ValueError("Unexpected archive contents")
        for member in members:
            restored = Path(folder) / member.name
            restored.parent.mkdir(parents=True, exist_ok=True)
            with tar.extractfile(member) as source, restored.open("xb") as out:
                out.write(source.read())
            restored.chmod(member.mode & 0o755)
        for name, (mode, oid) in files.items():
            restored = Path(folder) / name
            if (git("hash-object", "--no-filters", str(restored)).decode().strip() != oid or
                    bool(restored.stat().st_mode & 0o100) != (mode == "100755")):
                raise ValueError("Restore mismatch: " + name)
    checksum = hashlib.sha256(archive.read_bytes()).hexdigest()
    (destination / "SHA256SUMS").write_text(f"{checksum}  {archive.name}\n")
    print(f"Verified {len(files)} files at {revision} in {archive}")


if __name__ == "__main__":
    backup(Path(sys.argv[1]).resolve())
