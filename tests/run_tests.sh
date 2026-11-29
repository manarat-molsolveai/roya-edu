#!/bin/sh
# Runs the live security and end-to-end tests. Needs a Supabase personal access token
# (used only to create and delete throwaway test users and data). Never commit the token.
# usage: SUPABASE_ACCESS_TOKEN=... sh tests/run_tests.sh
set -e
cd "$(dirname "$0")"
: "${SUPABASE_ACCESS_TOKEN:?set SUPABASE_ACCESS_TOKEN}"
python3 security_test.py | tail -3
python3 e2e_bundle_coupon_receipt.py | tail -3
