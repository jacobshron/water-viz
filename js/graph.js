const graphStory = document.querySelector('.graph-story');
const highlightStages = [
    ["Ashokan", "Cannonsville", "Neversink", "Pepacton","Rondout","Schoharie"],
    ["Pepacton", "Ashokan", "Cannonsville"],
    ["Rondout"],
    ["Ashokan", "Cannonsville", "Neversink", "Pepacton","Rondout","Schoharie"]
];
let linePaths;
let droughtRects;

function clamp(value, min = 0, max = 1) {
    return Math.min(Math.max(value, min), max);
}

function revealProgress(scrollFraction, start, duration = 0.1) {
    return clamp((scrollFraction - start) / duration);
}

function updateGraphLayers() {
    if (!linePaths) return;

    const storyTop = graphStory.offsetTop;
    const storyHeight = graphStory.offsetHeight;
    const scrollable = Math.max(
        storyHeight - window.innerHeight,
        1
    );

    const scrollFraction = clamp(
        (window.scrollY - storyTop) / scrollable
    );

    const adjustedProgress = clamp(scrollFraction + 0.19);

    const stageIndex = Math.min(Math.floor(adjustedProgress * highlightStages.length), highlightStages.length - 1);

    const highlighted = highlightStages[stageIndex];

    linePaths
        .transition()
        .duration(100)
        .attr("opacity", d => highlighted.includes(d.name) ? 1 : 0.4)
        .attr("stroke-width", d => highlighted.includes(d.name) ? 3 : 1.5);

    if (droughtRects) {
        droughtRects
            .transition()
            .duration(300)
            .attr("opacity", stageIndex === 3 ? 0.25 : 0);
    }
}

export function initGraph() {

    // reservoir levels graph
    const margin = {
        top: 50,
        right: 30,
        bottom: 50,
        left: 65
    };

    const container = d3.select('#reservoir-chart');

    const width = 850;
    const height = 650;

    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const reservoirs = [
        "Ashokan",
        "Cannonsville",
        "Neversink",
        "Pepacton",
        "Rondout",
        "Schoharie"
    ];

    const parseDate = d3.timeParse("%-m/%-d/%y");

    d3.csv("data/reservoir_vols.csv", d => {
        return {
            date: parseDate(d["Point time"]),

            // Combine the two Ashokan reservoirs for each day.
            Ashokan: +d["Ashokan East"] + +d["Ashokan West"],
            Cannonsville: +d["Cannonsville"],
            Neversink: +d["Neversink"],
            Pepacton: +d["Pepacton"],
            Rondout: +d["Rondout"],
            Schoharie: +d["Schoharie"]
        };
    }).then(data => {

        // Remove invalid rows and sort chronologically.
        data = data.filter(d =>
            d.date !== null &&
            [
                d.Ashokan,
                d.Cannonsville,
                d.Neversink,
                d.Pepacton,
                d.Rondout,
                d.Schoharie
            ].every(Number.isFinite)
        );

        data.sort((a, b) => a.date - b.date);

        // Group daily observations by calendar month
        const monthly = Array.from(
            d3.rollup(
                data,
                rows => {
                    const result = {
                        date: d3.timeMonth.floor(rows[0].date)
                    };

                    const keys = [
                        "Ashokan",
                        "Cannonsville",
                        "Neversink",
                        "Pepacton",
                        "Rondout",
                        "Schoharie"
                    ];

                    keys.forEach(key => {
                        result[key] = d3.mean(rows, d => d[key]);
                    });

                    return result;
                },
                d => d3.timeMonth.floor(d.date)
            ).values()
        ).sort((a, b) => a.date - b.date);

        // Use monthly data for the graph below

        const series = reservoirs.map(name => ({
            name: name,
            values: monthly.map(d => ({
                date: d.date,
                volume: d[name]
            }))
        }));

        const svg = container
            .append("svg")
            .attr("viewBox", `0 0 ${width} ${height}`)
            .attr("width", "100%")
            .attr("height", "90%");

        const tooltip = d3.select("#reservoir-chart")
            .append("div")
            .attr("class", "graph-tooltip")
            .style("opacity", 0);

        // This group accounts for the margins
        const chart = svg.append("g")
            .attr("transform",
                `translate(${margin.left},${margin.top})`
            );

        const x = d3.scaleTime()
            .domain(d3.extent(monthly, d => d.date))
            .range([0, innerWidth]);

        const y = d3.scaleLinear()
            .domain([
                0,
                d3.max(monthly, d =>
                    d3.max(reservoirs, name => d[name])
                )
            ])
            .nice()
            .range([innerHeight, 0]);

        const droughtLayer = chart.append("g")
            .attr("class", "drought-period");

        d3.csv("data/D0-ulster-county-ny.csv", d => ({
            date: parseDate(d["ValidStart"]),
            percent: +d["D0"]
        })).then(droughtData => {

            // Remove invalid rows and sort chronologically
            const startDate = parseDate("11/1/2017");
            droughtData = droughtData.filter(d =>
                d.date !== null &&
                Number.isFinite(d.percent) &&
                d.date >= startDate
            );

            droughtData.sort((a, b) => a.date - b.date);

            // Find continuous periods where more than 50% was under D0
            const droughtPeriods = [];

            let currentPeriod = null;

            droughtData.forEach((d, i) => {

                // End of this week's observation period
                const nextDate = i < droughtData.length - 1
                    ? droughtData[i + 1].date
                    : new Date(d.date.getTime() + 7 * 24 * 60 * 60 * 1000);

                if (d.percent > 50) {

                    if (!currentPeriod) {
                        currentPeriod = {
                            start: d.date,
                            end: nextDate
                        };
                    } else {
                        currentPeriod.end = nextDate;
                    }

                } else if (currentPeriod) {

                    droughtPeriods.push(currentPeriod);
                    currentPeriod = null;

                }

            });

            // Include the final period if it reaches the end of the dataset
            if (currentPeriod) {
                droughtPeriods.push(currentPeriod);
            }

            svg.append("defs")
                .append("clipPath")
                .attr("id", "drought-clip")
                .append("rect")
                .attr("width", innerWidth)
                .attr("height", innerHeight);

            droughtLayer.attr("clip-path", "url(#drought-clip)");

            // Draw drought periods
            droughtRects = droughtLayer.selectAll(".drought-period")
                .data(droughtPeriods)
                .join("rect")
                .attr("class", "drought-period")
                .attr("x", d => x(d.start))
                .attr("y", 0)
                .attr("width", d => x(d.end) - x(d.start))
                .attr("height", innerHeight)
                .attr("fill", "#f5a180")
                .attr("opacity", 0)
                .style("pointer-events", "none");

        });
        
        const hoverLine = chart.append("line")
            .attr("class", "hover-line")
            .attr("y1", 0)
            .attr("y2", innerHeight)
            .attr("stroke", "white")
            .attr("stroke-width", 1)
            .attr("stroke-dasharray", "4,4")
            .style("opacity", 0);

        // X-axis title
        svg.append("text")
            .attr("x", margin.left + innerWidth / 2)
            .attr("y", height - 5)
            .attr("text-anchor", "middle")
            .attr("fill", "white")
            .text("Date");

        // Y-axis title
        svg.append("text")
            .attr("transform", "rotate(-90)")
            .attr("x", -(margin.top + innerHeight / 2))
            .attr("y", 18)
            .attr("text-anchor", "middle")
            .attr("fill", "white")
            .text("Average reservoir volume (billion gallons)");

        chart.append("g")
            .attr("transform", `translate(0, ${innerHeight})`)
            .call(d3.axisBottom(x));

        chart.append("g")
            .call(d3.axisLeft(y));

        const line = d3.line()
        .x(d => x(d.date))
        .y(d => y(d.volume));

        const color = d3.scaleOrdinal()
            .domain(reservoirs)
            .range(d3.schemeTableau10);

        linePaths = chart.selectAll(".reservoir-line")
            .data(series)
            .join("path")
            .attr("class", "reservoir-line")
            .attr("fill", "none")
            .attr("stroke", d => color(d.name))
            .attr("stroke-width", 2)
            .attr("d", d => line(d.values));

        const bisectDate = d3.bisector(d => d.date).left;

        const hoverArea = chart.append("rect")
            .attr("class", "hover-area")
            .attr("width", innerWidth)
            .attr("height", innerHeight)
            .attr("fill", "transparent")
            .style("pointer-events", "all")
            .style("cursor", "crosshair");

        hoverArea.on("mousemove", function(event) {

            const [mouseX, mouseY] = d3.pointer(event, chart.node());

            // Find the closest reservoir line
            let closest = null;
            let minDistance = Infinity;

            series.forEach(s => {

                const date = x.invert(mouseX);
                const index = bisectDate(s.values, date);

                const d = s.values[index];

                const lineY = y(d.volume);
                const distance = Math.abs(mouseY - lineY);

                if (distance < minDistance) {
                    minDistance = distance;
                    closest = {
                        name: s.name,
                        date: d.date,
                        volume: d.volume,
                        x: x(d.date),
                        y: lineY
                    };
                }

            });

            // Highlight the closest line
            linePaths
                .attr("stroke-width", d =>
                    d.name === closest.name ? 4 : 2
                );

            // Show dot
            chart.selectAll(".hover-dot")
                .data([closest])
                .join("circle")
                .attr("class", "hover-dot")
                .attr("cx", d => d.x)
                .attr("cy", d => d.y)
                .attr("r", 5)
                .attr("fill", d => color(d.name))
                .attr("stroke", "white")
                .attr("stroke-width", 1.5)
                .attr("pointer-events", "none");

            // Show tooltip
            tooltip
                .html(`
                    <strong>${closest.name}</strong>
                    <div>${d3.timeFormat("%B %Y")(closest.date)}</div>
                    <div>${closest.volume.toFixed(1)} billion gallons</div>
                `)
                .style("opacity", 1);

            const [tooltipX, tooltipY] =
                d3.pointer(event, container.node());

            tooltip
                .style("left", `${tooltipX + 10}px`)
                .style("top", `${tooltipY + 10}px`);

        })
        .on("mouseleave", function() {

            tooltip.style("opacity", 0);
            chart.selectAll(".hover-dot").remove();

            linePaths.attr("stroke-width", 2);

        });

        const legend = svg.append("g")
            .attr("transform", "translate(85, 0)");

        const legendItem = legend.selectAll(".legend-item")
            .data(reservoirs)
            .join("g")
            .attr("class", "legend-item")
            .attr("transform", (d, i) =>
                `translate(${(i % 3) * 180}, ${Math.floor(i / 3) * 28})`
            );

        legendItem.append("line")
            .attr("x1", 0)
            .attr("x2", 20)
            .attr("y1", 0)
            .attr("y2", 0)
            .attr("stroke", d => color(d))
            .attr("stroke-width", 3);

        legendItem.append("text")
            .attr("x", 27)
            .attr("y", 4)
            .text(d => d);

        updateGraphLayers();
    });

    window.addEventListener('scroll', () => {
        updateGraphLayers();
    }, { passive: true });

    updateGraphLayers();
}