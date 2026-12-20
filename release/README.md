# Frozen release candidate

This folder holds the exact tester archive, its candidate metadata and SHA-256
checksum. The tester website installs this archive via its own package.json and
lockfile. Do not silently replace an already published candidate's archive:
fixes after the release require a new RC version, tarball and checksum. The root
source demo can continue independently; it is not the version-pinned tester site.
