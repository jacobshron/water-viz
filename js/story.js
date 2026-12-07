const story = document.querySelector('.map-story');

let activeLayers = [];
let registeredLayers = [];

let backgroundColor = 'rgba(95, 95, 95, 0.5)';

function clamp(value, min = 0, max = 1) {
    return Math.min(Math.max(value, min), max);
}

function revealProgress(scrollFraction, start, duration = 0.1) {
    return clamp((scrollFraction - start) / duration);
}

function updateMapLayers(map) {
    const storyTop = story.offsetTop;
    const storyHeight = story.offsetHeight;
    const scrollable = Math.max(
        storyHeight - window.innerHeight,
        1
    );

    const scrollFraction = clamp(
        (window.scrollY - storyTop) / scrollable
    );

    const watersheds = revealProgress(scrollFraction, 0.0);
    const reservoirs = revealProgress(scrollFraction, 0.35);
    const aqueducts = revealProgress(scrollFraction, 0.6);

    map.setPaintProperty(
        'watersheds-layer',
        'fill-opacity',
        watersheds * 0.4
    );

    map.setPaintProperty(
        'watersheds-layer',
        'fill-outline-color',
        `rgba(215, 224, 240, ${watersheds})`
    );

    map.setPaintProperty(
        'reservoirs-layer',
        'fill-opacity',
        reservoirs
    );

    map.setPaintProperty(
        'aqueducts-layer',
        'line-opacity',
        aqueducts
    );

    map.setPaintProperty(
        'esopus-layer',
        'line-opacity',
        aqueducts
    );

    // Select the interactive layer based on scroll progress.
    let nextLayers = [];

    if (watersheds > 0.1) {
        nextLayers.push('watersheds-layer');
    }

    if (reservoirs > 0.5) {
        nextLayers.push('reservoirs-layer');
    }

    if (aqueducts > 0.1) {
        nextLayers.push('aqueducts-layer');
    }

    if (JSON.stringify(nextLayers) !== JSON.stringify(activeLayers)) {
        activeLayers = nextLayers;
        updateInteractiveLayer(map);
    }
}

function updateInteractiveLayer(map) {
    popup.remove();

    if (activeLayers.length === 0) return;

    for (const layer of activeLayers) {
        map.on('mouseleave', layer, onFeatureLeave);
        registeredLayers.push(layer);
    }
}

let popup;


function onMapMouseMove(e) {
    const map = e.target;

    // Search a radius around the cursor.
    const radius = 5;

    if (activeLayers.length === 0) {
        popup.remove();
        return;
    }

    const features = map.queryRenderedFeatures(
        [
            [e.point.x - radius, e.point.y - radius],
            [e.point.x + radius, e.point.y + radius]
        ],
        {
            layers: activeLayers
        }
    );

    if (features.length === 0) {
        popup.remove();
        return;
    }

    const feature = features[0];

    const name =
        feature.properties?.Name ??
        feature.properties?.name ??
        'Unknown';

    const watershed =
        feature.properties?.Watershed ??
        feature.properties?.watershed ??
        'Unknown';

    const content = getPopupContent(feature);

    if (!content) {
        popup.remove();
        return;
    }

    popup
        .setLngLat(feature.geometry.type === 'Point'
            ? feature.geometry.coordinates
            : e.lngLat)
        .setMaxWidth('none')
        .setHTML(content)
        .addTo(map);

    popup.getElement().querySelector('.mapboxgl-popup-content')
        .style.backgroundColor = backgroundColor;
}

function getPopupContent(feature) {
    const props = feature.properties;

    switch (feature.layer.id) {

        case 'watersheds-layer':
            
            backgroundColor = 'rgba(127, 180, 199, 0.7)';
            return `
                <div class="reservoir-popup">
                    <strong>${props.Name}</strong>
                    <div>Area: ${(props.Shape_Area / 2.59e+6).toFixed(2)} sq mi</div>
                </div>
            `;

        case 'reservoirs-layer':

            backgroundColor = 'rgba(147, 212, 201, 0.7)';
            return `
                <div class="reservoir-popup">
                    <strong>${props.name}</strong>
                    <div>Watershed: ${props.watershed}</div>
                    <div>Volume: ${(props.volume)} billion gal</div>
                </div>
            `;

        case 'aqueducts-layer':
        case 'esopus-layer':

            backgroundColor = 'rgba(203, 185, 142, 0.7)';
            return `
                <div class="reservoir-popup">
                    <strong>${props.Name}</strong>
                    <div>Flow Rate: ${(props.flow)} MGD</div>
                </div>
            `;

        default:
            return null;
    }
}


function onFeatureLeave() {
    popup.remove();
}

export function initStory(map) {
    popup = new mapboxgl.Popup({
        closeButton: false,
        closeOnClick: false,
        offset: 8
    });

    map.on('mousemove', onMapMouseMove);

    window.addEventListener('scroll', () => {
        updateMapLayers(map);
    }, { passive: true });

    updateMapLayers(map);
}
