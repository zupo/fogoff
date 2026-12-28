.PHONY: check
check:
	node --check model/city.js
	node fog.test.mjs
