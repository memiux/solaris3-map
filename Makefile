PORT ?= 8000

.DEFAULT_GOAL := serve

.PHONY: serve open stop

serve:
	@echo "→ http://localhost:$(PORT)"
	@python3 -m http.server $(PORT)

open:
	@open http://localhost:$(PORT)

stop:
	@pkill -f "http.server $(PORT)" && echo "stopped" || echo "no server on $(PORT)"
