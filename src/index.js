import { SVG } from '@svgdotjs/svg.js';
import '@svgdotjs/svg.panzoom.js'

let draw;               // главный SVG-холст
let sensorsGroup;       // группа для всех датчиков (очищается при обновлении)
let selectedSensor = null;
let currentSensors = []; // храним последние данные, чтобы перерисовать при выборе

document.addEventListener('DOMContentLoaded', () => {
	draw = SVG().addTo('#canvas-container').size('100%', '100%');
	createCanvas();
	initPanZoom();
	fetchSensors();
	setInterval(fetchSensors, 2000);
});

function createCanvas() {
	const gridSize = 40;
	const pattern = draw.pattern(gridSize, gridSize, (add) => {
		add.rect(gridSize, gridSize).fill('#26375D');
		add.line(0, 0, 0, gridSize).stroke({ color: '#385088', width: 1 });
		add.line(0, 0, gridSize, 0).stroke({ color: '#385088', width: 1 });
	});
	// Фон на весь холст
	draw.rect('100%', '100%').fill(pattern);

	// Отдельная группа для датчиков (будет очищаться)
	sensorsGroup = draw.group();
}

async function fetchSensors() {
	try {
		const response = await fetch('http://127.0.0.1:5000/api/sensors');
		const sensors = await response.json();
		currentSensors = sensors;   // сохраняем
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

	// Очищаем все старые датчики (фон и Defs остаются)
	sensorsGroup.clear();

	const containerWidth = draw.node.clientWidth || 800;
	const containerHeight = draw.node.clientHeight || 600;

	const cols = 3;
	const rows = Math.ceil(sensors.length / cols);
	const cardWidth = 150;
	const cardHeight = 120;
	const gapX = 40;
	const gapY = 40;
	const startX = 0;
	const startY = 0;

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

		// Создаём группу внутри sensorsGroup
		const group = SVG()
			.addClass('sensor-group')
			.data('sensor', sensor)




		// Фон карточки (координаты относительно группы: 0,0)
		group.rect(cardWidth, cardHeight)
			.radius(8)
			.fill('#ffffff')
			.stroke({
				width: isSelected ? 3 : 2,
				color: isSelected ? '#2c3e50' : '#cccccc'
			});

		// Индикатор статуса (круг)
		group.circle(12)
			.fill(statusColor)
			.move(10, 10);

		// Название датчика
		group.text(sensor.name)
			.font({ size: 14, weight: 'bold', fill: '#333333' })
			.move(30, 8);

		// KKS код
		group.text(sensor.kks)
			.font({ size: 10, fill: '#777777' })
			.move(30, 26);

		// Значение + единица измерения
		group.text(`${sensor.current_val} ${sensor.unit}`)
			.font({ size: 18, weight: 'bold', fill: statusColor })
			.move(10, 50);

		// Диапазон min – max
		group.text(`${sensor.min_val} – ${sensor.max_val} ${sensor.unit}`)
			.font({ size: 10, fill: '#999999' })
			.move(10, 75);



		// Клик по датчику
		group.click(() => selectSensor(sensor));
		group.attr('x', x);
		group.attr('y', y)


		sensorsGroup.add(group)
	});
}

function selectSensor(sensor) {
	selectedSensor = sensor;

	// Обновляем правую панель
	document.getElementById('sensor-detail-name').textContent = sensor.name;
	document.getElementById('detail-kks').textContent = sensor.kks;
	document.getElementById('detail-value').textContent = sensor.current_val;
	document.getElementById('detail-unit').textContent = sensor.unit;

	const status = getStatus(sensor.current_val, sensor.min_val, sensor.max_val);
	const statusText =
		status === 'critical' ? 'Критический' :
			status === 'warning' ? 'Предупреждение' :
				'Норма';
	const statusEl = document.getElementById('detail-status');
	statusEl.textContent = statusText;
	statusEl.className = `status-${status}`;

	document.getElementById('detail-min').textContent = sensor.min_val;
	document.getElementById('detail-max').textContent = sensor.max_val;

	// Показываем блок с информацией
	document.getElementById('no-selection').style.display = 'none';
	document.getElementById('sensor-detail-info').style.display = 'block';

	// Мгновенно перерисовываем холст, чтобы обновить выделение
	if (currentSensors.length > 0) {
		renderSensors(currentSensors);
	}
}

function initPanZoom() {
	// Параметры:
	// - zoomMin / zoomMax: пределы масштаба
	// - zoomFactor: шаг зума колёсиком
	// - panButton: кнопка мыши для перетаскивания (middle – средняя кнопка)
	// - wheelZoom: true (по умолчанию) – зум колёсиком
	// Левый клик остаётся свободным для выбора датчиков.
	draw.panZoom({
		panButton: 'middle',    // перетаскивание средней кнопкой
		zoomMin: 0.5,
		zoomMax: 3,
		zoomFactor: 0.1,
		wheelZoom: true
	});
}

// Для удобства добавим кнопки управления зумом (можно вызвать из HTML)
// Функции, которые можно привязать к кнопкам
window.zoomIn = () => {
	draw.zoom(0.1, { x: draw.node.clientWidth / 2, y: draw.node.clientHeight / 2 });
};
window.zoomOut = () => {
	draw.zoom(-0.1, { x: draw.node.clientWidth / 2, y: draw.node.clientHeight / 2 });
};
window.zoomReset = () => {
	draw.zoom(1);           // вернуть исходный масштаб
	draw.pan(0, 0);         // сбросить смещение
};
