// Fairlight AudioInternalPortType.AuxOut and AudioAuxOut. Some SDI embedders
// identify the AUX only in their display name.
function isAux(output) {
	return output.internalPortType === 10 || output.internalPortType === 11 ||
		/\baux(?:\b|\d|_)/i.test(output.name)
}

function showEmpty(panel, message) {
	const text = document.createElement('p')
	text.className = 'routing-empty'
	text.textContent = message
	panel.replaceChildren(text)
}

function buildAuxList(panel, sources, outputs, setRoute) {
	const list = document.createElement('div')
	list.className = 'aux-list'
	const header = document.createElement('div')
	header.className = 'aux-heading'
	header.innerHTML = '<span>AUX output</span><span>Audio source</span>'
	list.append(header)

	const options = document.createElement('select')
	const unknown = new Option('Unknown source', '')
	unknown.disabled = true
	unknown.hidden = true
	options.add(unknown)
	for (const source of sources) {
		options.add(new Option(source.name, String(source.id)))
	}

	for (const output of outputs) {
		const row = document.createElement('label')
		row.className = 'aux-row'
		const name = document.createElement('span')
		name.textContent = output.name
		const select = options.cloneNode(true)
		select.addEventListener('change', () => {
			const sourceId = Number(select.value)
			// Keep the last confirmed source visible until the switcher reports the change.
			select.value = select.dataset.confirmed
			setRoute(output.id, sourceId)
		})
		row.append(name, select)
		list.append(row)
	}
	panel.replaceChildren(list)
}

export function createRoutingView(setRoute, buildMatrix, updateMatrixActiveStates) {
	const aux = document.getElementById('aux-container')
	const matrix = document.getElementById('matrix-container')
	const tabs = Array.from(document.querySelectorAll('.routing-tabs [role="tab"]'))
	let structure = ''
	let hasRoutingData = false
	let matrixBuilt = false

	function renderMatrix() {
		if (matrix.hidden || !hasRoutingData) return
		if (matrixBuilt) {
			updateMatrixActiveStates()
		} else {
			buildMatrix()
			matrixBuilt = true
		}
	}

	for (const tab of tabs) {
		tab.addEventListener('click', () => {
			for (const item of tabs) {
				const active = item === tab
				item.setAttribute('aria-selected', String(active))
				item.tabIndex = active ? 0 : -1
				document.getElementById(item.getAttribute('aria-controls')).hidden = !active
			}
			renderMatrix()
		})
		tab.addEventListener('keydown', (event) => {
			if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
			event.preventDefault()
			let next = tabs.find(item => item !== tab)
			if (event.key === 'Home') next = tabs[0]
			if (event.key === 'End') next = tabs[1]
			next.focus()
			next.click()
		})
	}

	return function updateRouting(connected, sources, outputs) {
		hasRoutingData = connected && sources.length > 0 && outputs.length > 0
		if (!hasRoutingData) {
			structure = ''
			matrixBuilt = false
			const message = connected ? 'No audio routing data available.' : 'Enter an ATEM IP address and click Connect to begin.'
			showEmpty(aux, message)
			showEmpty(matrix, message)
			return
		}

		const auxOutputs = outputs.filter(isAux)
		// Renames and split stereo changes can leave the number of crosspoints unchanged.
		const key = JSON.stringify([
			sources.map(source => [source.id, source.name, source.internalPortType, source.externalPortType]),
			outputs.map(output => [output.id, output.name, output.internalPortType, output.externalPortType]),
		])
		if (structure !== key) {
			structure = key
			matrixBuilt = false
			matrix.replaceChildren()
			if (!auxOutputs.length) {
				showEmpty(aux, 'No AUX outputs found. Open Matrix to see all outputs.')
			} else {
				buildAuxList(aux, sources, auxOutputs, setRoute)
			}
		}

		const available = new Set(sources.map(source => source.id))
		aux.querySelectorAll('select').forEach((select, index) => {
			const { sourceId } = auxOutputs[index]
			const value = available.has(sourceId) ? String(sourceId) : ''
			if (select.dataset.confirmed !== value) {
				select.dataset.confirmed = value
				select.value = value
			}
		})
		renderMatrix()
	}
}
