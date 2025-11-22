#!/bin/bash
set -e

# Script to build and install extension directly to Freelens
FREELENS_DIR="$HOME/Library/Application Support/Freelens"
FREELENS_EXTENSIONS_DIR="$FREELENS_DIR/extensions"

# Read extension name from package.json
EXTENSION_NAME=$(node -p "require('./package.json').name")
# Use "freelens-ext-{name}" pattern for folder (matching k-menu's pattern)
EXTENSION_FOLDER_NAME="freelens-ext-$EXTENSION_NAME"
EXTENSION_REAL_PATH="$FREELENS_EXTENSIONS_DIR/$EXTENSION_FOLDER_NAME"

echo "📦 Building extension..."
pnpm build

echo "📥 Installing to Freelens..."

# Ensure the extensions directory exists
mkdir -p "$FREELENS_EXTENSIONS_DIR"
mkdir -p "$FREELENS_DIR/node_modules"

# Symlink path in node_modules
EXTENSION_SYMLINK_PATH="$FREELENS_DIR/node_modules/$EXTENSION_NAME"

# Remove existing installation in extensions directory
if [ -d "$EXTENSION_REAL_PATH" ]; then
    echo "📁 Removing existing installation in extensions..."
    rm -rf "$EXTENSION_REAL_PATH"
fi

# Remove existing symlink in node_modules
if [ -L "$EXTENSION_SYMLINK_PATH" ]; then
    echo "🔗 Removing existing symlink in node_modules..."
    rm "$EXTENSION_SYMLINK_PATH"
elif [ -d "$EXTENSION_SYMLINK_PATH" ]; then
    echo "📁 Removing existing directory in node_modules..."
    rm -rf "$EXTENSION_SYMLINK_PATH"
fi

# Copy the built extension to Freelens extensions directory
echo "📋 Copying extension files..."
cp -r "$PWD" "$EXTENSION_REAL_PATH"

# Install production dependencies in the extension directory
echo "📦 Installing production dependencies..."
cd "$EXTENSION_REAL_PATH"
pnpm install --prod --ignore-scripts

# Create symlink from node_modules to extensions directory
echo "🔗 Creating symlink in node_modules..."
ln -s "$EXTENSION_REAL_PATH" "$EXTENSION_SYMLINK_PATH"

echo "✅ Extension installed!"
echo "   📁 Extension: $EXTENSION_REAL_PATH"
echo "   🔗 Symlink: $EXTENSION_SYMLINK_PATH"
echo "⚠️  Please restart Freelens to load the updated extension"