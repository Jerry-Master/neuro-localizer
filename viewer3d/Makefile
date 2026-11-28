# Atajos del pipeline (desde viewer3d/). Variables: RAW_DIR=../atlas  PYTHON=.venv/bin/python
.PHONY: all venv fetch verify clean nii
PY ?= $(if $(PYTHON),$(PYTHON),$(if $(wildcard .venv/bin/python),.venv/bin/python,python3))
all:            ## fetch -> build de todas las capas -> registry -> verificación
	bash pipeline/build_all.sh
venv:           ## venv de Python con versiones fijadas
	python3 -m venv .venv && .venv/bin/pip install -r pipeline/requirements.txt
fetch:
	bash pipeline/fetch_raw.sh
verify:
	python3 pipeline/verify.py raw && python3 pipeline/verify.py outputs
nii:            ## un NIfTI de etiquetas por atlas -> $$RAW_DIR/nii (sin red; requiere fetch hecho)
	$(PY) pipeline/export_nii.py $(if $(RAW_DIR),--raw "$(RAW_DIR)") $(if $(NII_DIR),--out "$(NII_DIR)") $(if $(ONLY),--only "$(ONLY)")
clean:          ## borra intermedios (no toca raw/ ni public/)
	rm -rf pipeline/out
