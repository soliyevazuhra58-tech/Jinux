"""Module entrypoint wrapper so `python3 -m jbuild_cli` invokes cli.main()."""

from cli import main

if __name__ == "__main__":
    raise SystemExit(main())
