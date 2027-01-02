# Herdr can outlive the nix-shell that supplied its temporary directory.
# Fix stale paths before plugin-async-prompt.fish calls mktemp.
if status is-interactive; and set -q HERDR_PANE_ID
    for name in TMPDIR TMP TEMP TEMPDIR
        set -l dir "$$name"
        test -n "$dir"; or continue
        if not test -d "$dir"; or not test -w "$dir"; or not test -x "$dir"
            set -gx $name /tmp
        end
    end
end
