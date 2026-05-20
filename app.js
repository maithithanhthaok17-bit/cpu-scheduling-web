document.addEventListener("DOMContentLoaded", function initApp() {
  const scheduler = window.SchedulerCore;
  const sampleProcesses = [
    { id: "P1", arrival: 0, burst: 5, priority: 2 },
    { id: "P2", arrival: 1, burst: 3, priority: 1 },
    { id: "P3", arrival: 2, burst: 8, priority: 4 },
    { id: "P4", arrival: 3, burst: 6, priority: 3 },
  ];

  const processTableBody = document.getElementById("processTableBody");
  const resultTableBody = document.getElementById("resultTableBody");
  const algorithmSelect = document.getElementById("algorithmSelect");
  const quantumField = document.getElementById("quantumField");
  const quantumInput = document.getElementById("quantumInput");
  const inputPriorityHeader = document.getElementById("inputPriorityHeader");
  const inputActionHeader = document.getElementById("inputActionHeader");
  const resultPriorityHeader = document.getElementById("resultPriorityHeader");
  const ganttChart = document.getElementById("ganttChart");
  const ganttTimeline = document.getElementById("ganttTimeline");
  const selectedAlgorithmLabel = document.getElementById("selectedAlgorithmLabel");
  const avgWaitingLabel = document.getElementById("avgWaitingLabel");
  const avgTurnaroundLabel = document.getElementById("avgTurnaroundLabel");
  const finishTimeLabel = document.getElementById("finishTimeLabel");
  const ganttNote = document.getElementById("ganttNote");

  function createInput(value, type, min) {
    const input = document.createElement("input");
    input.type = type || "text";
    input.value = value;
    if (typeof min !== "undefined" && min !== null) {
      input.min = min;
    }
    return input;
  }

  function addProcessRow(process) {
    const row = document.createElement("tr");
    const current = process || {};

    const processInput = createInput(current.id || `P${processTableBody.children.length + 1}`);
    const arrivalInput = createInput(current.arrival ?? 0, "number", 0);
    const burstInput = createInput(current.burst ?? 1, "number", 1);
    const priorityInput = createInput(current.priority ?? 1, "number", 0);

    [processInput, arrivalInput, burstInput, priorityInput].forEach((input) => {
      const cell = document.createElement("td");
      cell.appendChild(input);
      if (input === priorityInput) {
        cell.className = "input-priority-cell";
      }
      row.appendChild(cell);
    });

    const actionCell = document.createElement("td");
    actionCell.className = "input-action-cell";
    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "icon-button";
    removeButton.textContent = "Xoa";
    removeButton.addEventListener("click", function removeRow() {
      row.remove();
      if (!processTableBody.children.length) {
        addProcessRow();
      }
    });

    actionCell.appendChild(removeButton);
    row.appendChild(actionCell);
    processTableBody.appendChild(row);
  }

  function getProcessesFromTable() {
    return Array.from(processTableBody.querySelectorAll("tr")).map((row) => {
      const inputs = row.querySelectorAll("input");
      return {
        id: inputs[0].value,
        arrival: Number(inputs[1].value),
        burst: Number(inputs[2].value),
        priority: Number(inputs[3].value),
      };
    });
  }

  function renderResultTable(processes) {
    resultTableBody.innerHTML = "";

    processes.forEach((process) => {
      const row = document.createElement("tr");
      const values = [
        process.id,
        process.arrival,
        process.burst,
        process.priority,
        process.completion,
        process.waiting,
        process.turnaround,
      ];

      values.forEach((value, index) => {
        const cell = document.createElement("td");
        cell.textContent = value;
        if (index === 3) {
          cell.className = "result-priority-cell";
        }
        row.appendChild(cell);
      });
      resultTableBody.appendChild(row);
    });

    syncOptionalColumns();
  }

  function renderGantt(model) {
    ganttChart.className = "gantt-chart";
    ganttChart.innerHTML = "";
    ganttTimeline.innerHTML = "";

    model.segments.forEach((segment, index) => {
      const segmentElement = document.createElement("article");
      segmentElement.className = `gantt-segment${segment.idle ? " idle" : ""}`;
      segmentElement.style.flex = `${Math.max(segment.duration, 1)} 0 0`;

      if (!segment.idle) {
        segmentElement.style.background = model.colors[segment.processId];
      }

      const startLabel = document.createElement("small");
      startLabel.textContent = `Tu ${segment.start}`;
      const title = document.createElement("div");
      title.textContent = segment.processId;
      const endLabel = document.createElement("span");
      endLabel.textContent = `${segment.end} (${segment.duration})`;

      segmentElement.append(startLabel, title, endLabel);
      ganttChart.appendChild(segmentElement);

      if (index === 0) {
        const firstMark = document.createElement("span");
        firstMark.className = "timeline-mark";
        firstMark.textContent = segment.start;
        ganttTimeline.appendChild(firstMark);
      }

      const mark = document.createElement("span");
      mark.className = "timeline-mark";
      mark.textContent = segment.end;
      ganttTimeline.appendChild(mark);
    });
  }

  function resetResultState(message) {
    ganttChart.className = "gantt-chart empty-state";
    ganttChart.textContent = message;
    ganttTimeline.innerHTML = "";
    resultTableBody.innerHTML = `<tr><td colspan="7" class="empty-row">${message}</td></tr>`;
    selectedAlgorithmLabel.textContent = "Chua mo phong";
    avgWaitingLabel.textContent = "0.00";
    avgTurnaroundLabel.textContent = "0.00";
    finishTimeLabel.textContent = "0";
    syncOptionalColumns();
  }

  function renderSimulation(model) {
    selectedAlgorithmLabel.textContent = model.algorithmLabel;
    avgWaitingLabel.textContent = model.averageWaiting.toFixed(2);
    avgTurnaroundLabel.textContent = model.averageTurnaround.toFixed(2);
    finishTimeLabel.textContent = String(model.finishTime);
    ganttNote.textContent = `Co ${model.segments.length} doan thuc thi trong timeline.`;
    renderGantt(model);
    renderResultTable(model.processes);
  }

  function handleSimulation() {
    try {
      const result = scheduler.simulateScheduling(algorithmSelect.value, getProcessesFromTable(), {
        quantum: quantumInput.value,
      });
      renderSimulation(scheduler.buildVisualizationModel(result));
    } catch (error) {
      resetResultState(error.message);
      ganttNote.textContent = "Vui long kiem tra lai du lieu nhap.";
    }
  }

  function loadSampleData() {
    processTableBody.innerHTML = "";
    sampleProcesses.forEach((process) => addProcessRow(process));
    handleSimulation();
  }

  function syncQuantumVisibility() {
    quantumField.style.display = algorithmSelect.value === "rr" ? "grid" : "none";
  }

  function syncOptionalColumns() {
    const usesPriority = algorithmSelect.value === "priority";
    const priorityDisplay = usesPriority ? "" : "none";

    inputPriorityHeader.style.display = priorityDisplay;
    resultPriorityHeader.style.display = priorityDisplay;

    Array.from(document.querySelectorAll(".input-priority-cell, .result-priority-cell")).forEach((cell) => {
      cell.style.display = priorityDisplay;
    });
  }

  document.getElementById("addRowBtn").addEventListener("click", function onAdd() {
    addProcessRow();
  });
  document.getElementById("loadSampleBtn").addEventListener("click", loadSampleData);
  document.getElementById("simulateBtn").addEventListener("click", handleSimulation);
  algorithmSelect.addEventListener("change", function onChange() {
    syncQuantumVisibility();
    syncOptionalColumns();
    handleSimulation();
  });

  syncQuantumVisibility();
  syncOptionalColumns();
  loadSampleData();
});
