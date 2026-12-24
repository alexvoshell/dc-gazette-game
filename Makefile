.PHONY: test check unit dev build format lint typecheck

# Default target: run all verification steps (typecheck, lint, format check, tests, build)
check:
	npm run typecheck
	npm run lint
	npm run format:check
	npm test
	npm run build

# Alias for check so `make test` runs the full suite (tests, lints, format, typecheck, build)
test: check

unit:
	npm test

dev:
	npm run dev

build:
	npm run build

lint:
	npm run lint

typecheck:
	npm run typecheck

format:
	npm run format
