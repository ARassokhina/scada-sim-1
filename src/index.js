import { SVG } from '@svgdotjs/svg.js';
import '@svgdotjs/svg.panzoom.js';

let draw;
let sensorsGroup;
let selectedSensor = null;
let currentSensors = [];

document.addEventListener('DOMContentLoaded', () => {
	const container = document.getElementById('canvas-container');
	const width = container.clientWidth || 800;
	const height = container.clientHeight || 600;

	draw = SVG().addTo(container)
		.size('100%', '100%')
		.viewbox(0, 0, width, height);

	createCanvas();
	initPanZoom();
	fetchSensors();
	setInterval(fetchSensors, 2000);

	window.addEventListener('resize', () => {
		const w = container.clientWidth;
		const h = container.clientHeight;
		draw.viewbox(0, 0, w, h);
	});
});

function createCanvas() {
	// Фон больше не рисуется в SVG – он задан через CSS.
	sensorsGroup = draw.group();
}

function initPanZoom() {
	let panZoomSwitchOn = () => {
		draw.panZoom(
			{
				zoomMin: 0.5,
				zoomMax: 3,
				zoomFactor: 0.1,
				margins: false,
			});
	}
	panZoomSwitchOn();
	draw.on('zoom', (ev) => {
		let detail = ev.detail;
	});
	let panZoom = 1;
	draw.mousedown((event) => {
		event.target.style.cursor = 'grab';
		if (event.ctrlKey || event.buttons === 2) {
			draw.panZoom(false);
			panZoom = 0;
		}
	});
	draw.mouseup(() => {
		event.target.style.cursor = 'default';
		if (!panZoom) panZoomSwitchOn();
		panZoom = 1;
	});
	draw.on('panEnd', () => {

	});

}

window.zoomIn = () => {
	draw.zoom(0.1, { x: draw.node.clientWidth / 2, y: draw.node.clientHeight / 2 });
};
window.zoomOut = () => {
	draw.zoom(-0.1, { x: draw.node.clientWidth / 2, y: draw.node.clientHeight / 2 });
};
window.zoomReset = () => {
	draw.zoom(1);
	draw.pan(0, 0);
};

async function fetchSensors() {
	try {
		const response = await fetch('http://127.0.0.1:5000/api/sensors');
		const sensors = await response.json();
		currentSensors = sensors;
		renderSensors(sensors);
		document.getElementById('updateTime').innerHTML =
			`Последнее обновление: ${new Date().toLocaleTimeString()}`;
	} catch (error) {
		console.error('Ошибка загрузки:', error);
	}
}

function getStatus(value, min_val, max_val) {
	if (value > max_val * 0.7) return 'critical';
	if (value < min_val + (max_val - min_val) * 0.3) return 'warning';
	return 'normal';
}

function renderSensors(sensors) {
	if (!sensorsGroup) return;
	sensorsGroup.clear();

	const cols = 3;
	const rows = Math.ceil(sensors.length / cols);
	const cardWidth = 150;
	const cardHeight = 120;
	const gapX = 40;
	const gapY = 40;
	const startX = 100;
	const startY = 100;

	sensors.forEach((sensor, index) => {
		const col = index % cols;
		const row = Math.floor(index / cols);
		const x = startX + col * (cardWidth + gapX);
		const y = startY + row * (cardHeight + gapY);

		const status = getStatus(sensor.current_val, sensor.min_val, sensor.max_val);
		let statusColor;
		if (status === 'critical') statusColor = '#ff4444';
		else if (status === 'warning') statusColor = '#ffaa00';
		else statusColor = '#44aa44';

		const isSelected = selectedSensor && sensor.kks === selectedSensor.kks;

		// Вложенный SVG (как вы просили)
		const nested = SVG()
			.addClass('sensor-group')
			.data('sensor', sensor);

		nested.rect(cardWidth, cardHeight)
			.radius(8)
			.fill('#ffffff')
			.stroke({
				width: isSelected ? 3 : 2,
				color: isSelected ? '#2c3e50' : '#cccccc'
			});

		nested.circle(12)
			.fill(statusColor)
			.move(10, 10);

		nested.text(sensor.name)
			.font({ size: 14, weight: 'bold', fill: '#333333' })
			.move(30, 8);

		nested.text(sensor.kks)
			.font({ size: 10, fill: '#777777' })
			.move(30, 26);

		nested.text(`${sensor.current_val} ${sensor.unit}`)
			.font({ size: 18, weight: 'bold', fill: statusColor })
			.move(10, 50);

		nested.text(`${sensor.min_val} – ${sensor.max_val} ${sensor.unit}`)
			.font({ size: 10, fill: '#999999' })
			.move(10, 75);

		nested.click(() => selectSensor(sensor));

		nested.attr('x', x);
		nested.attr('y', y);
		sensorsGroup.add(nested);
	});
}

function selectSensor(sensor) {
	selectedSensor = sensor;

	document.getElementById('sensor-detail-name').textContent = sensor.name;
	document.getElementById('detail-kks').textContent = sensor.kks;
	document.getElementById('detail-value').textContent = sensor.current_val;
	document.getElementById('detail-unit').textContent = sensor.unit;

	const status = getStatus(sensor.current_val, sensor.min_val, sensor.max_val);
	const statusText =
		status === 'critical' ? 'Критический' :
			status === 'warning' ? 'Предупреждение' : 'Норма';
	const statusEl = document.getElementById('detail-status');
	statusEl.textContent = statusText;
	statusEl.className = `status-${status}`;

	document.getElementById('detail-min').textContent = sensor.min_val;
	document.getElementById('detail-max').textContent = sensor.max_val;

	document.getElementById('sensor-detail-info').style.display = 'block';

	if (currentSensors.length > 0) {
		renderSensors(currentSensors);
	}
}
