#!/usr/bin/env bash
#
# Build a .xar package for the Medeia eXist-db application.
# Usage: ./build-xar.sh
#
# The output file is written to the build/ directory.
#

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SOURCE_DIR="$SCRIPT_DIR/medeia-existdb"
BUILD_DIR="$SCRIPT_DIR/build"

# Extract package version from expath-pkg.xml (skip the <?xml version="..."> declaration)
VERSION=$(sed -n '/package/,/<\/package/s/.*version="\([^"]*\)".*/\1/p' "$SOURCE_DIR/expath-pkg.xml" | head -1)
if [ -z "$VERSION" ]; then
    VERSION="1.0.0"
    echo "Warning: could not parse version from expath-pkg.xml, defaulting to $VERSION"
fi

XAR_NAME="medeia-${VERSION}.xar"

echo "Building $XAR_NAME ..."

mkdir -p "$BUILD_DIR"
rm -f "$BUILD_DIR/$XAR_NAME"

cd "$SOURCE_DIR"

zip -r "$BUILD_DIR/$XAR_NAME" . \
    -x ".DS_Store" \
    -x "*/.DS_Store" \
    -x "*.gitkeep" \
    -x ".git/*" \
    -x "pre-install.xql" \
    -x "post-install.xql" \
    -x "icon.png" \
    -x "xslt/*" \
    -x "xslt/"

echo ""
echo "Package built: build/$XAR_NAME"
echo "Size: $(du -h "$BUILD_DIR/$XAR_NAME" | cut -f1)"
echo ""
echo "Install via the eXist-db Package Manager or:"
echo "  curl -u admin:PASSWORD -F package=@build/$XAR_NAME http://localhost:8080/exist/rest/db/system/repo/deploy"
