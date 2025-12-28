#!/bin/bash
# Generate binhex encoded key from JWT_SECRET for NGINX auth_jwt_key

if [ -z "$1" ]; then
    echo "Usage: $0 <jwt-secret>"
    echo "Example: $0 \"my-super-secret-key\""
    exit 1
fi

JWT_SECRET="$1"

# Convert to hex
BINHEX=$(echo -n "$JWT_SECRET" | xxd -p | tr -d '\n')

echo "========================================="
echo "JWT Secret: $JWT_SECRET"
echo "========================================="
echo "Binhex Key: $BINHEX"
echo "========================================="
echo ""
echo "Add this to your nginx jwt.conf:"
echo "auth_jwt_key \"$BINHEX\";"
echo ""
