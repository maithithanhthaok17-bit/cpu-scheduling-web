(function attachSchedulerCore(global) {
  const COLORS = [
    "#0f766e",
    "#c26d35",
    "#2563eb",
    "#8b5cf6",
    "#ef4444",
    "#0891b2",
    "#65a30d",
    "#db2777",
  ];

  function normalizeProcesses(processes) {
    if (!Array.isArray(processes) || processes.length === 0) {
      throw new Error("Danh sach tien trinh khong duoc de trong.");
    }

    return processes.map((process, index) => {
      const id = String(process.id || `P${index + 1}`).trim();
      const arrival = Number(process.arrival);
      const burst = Number(process.burst);
      const priority = Number(process.priority ?? 0);

      if (!id) {
        throw new Error(`Tien trinh tai dong ${index + 1} chua co ten.`);
      }
      if (!Number.isFinite(arrival) || arrival < 0) {
        throw new Error(`Arrival Time cua ${id} khong hop le.`);
      }
      if (!Number.isFinite(burst) || burst <= 0) {
        throw new Error(`Burst Time cua ${id} phai lon hon 0.`);
      }
      if (!Number.isFinite(priority)) {
        throw new Error(`Priority cua ${id} khong hop le.`);
      }

      return {
        id,
        arrival,
        burst,
        priority,
        order: index,
        remaining: burst,
        completion: 0,
        waiting: 0,
        turnaround: 0,
      };
    });
  }

  function addIdleSegment(segments, start, end) {
    if (end > start) {
      segments.push({ processId: "Idle", start, end, duration: end - start, idle: true });
    }
  }

  function summarize(processes, segments, algorithmLabel) {
    const sorted = [...processes].sort((a, b) => a.order - b.order);
    const totalWaiting = sorted.reduce((sum, process) => sum + process.waiting, 0);
    const totalTurnaround = sorted.reduce((sum, process) => sum + process.turnaround, 0);
    const finishTime = segments.length ? segments[segments.length - 1].end : 0;

    return {
      algorithmLabel,
      processes: sorted,
      segments,
      averageWaiting: totalWaiting / sorted.length,
      averageTurnaround: totalTurnaround / sorted.length,
      finishTime,
    };
  }

  function calculateProcessMetrics(process) {
    process.turnaround = process.completion - process.arrival;
    process.waiting = process.turnaround - process.burst;
  }

  function byArrivalThenOrder(a, b) {
    return a.arrival - b.arrival || a.order - b.order;
  }

  function fcfs(processes) {
    const queue = normalizeProcesses(processes).sort(byArrivalThenOrder);
    const segments = [];
    let currentTime = 0;

    queue.forEach((process) => {
      if (currentTime < process.arrival) {
        addIdleSegment(segments, currentTime, process.arrival);
        currentTime = process.arrival;
      }

      const start = currentTime;
      currentTime += process.burst;
      process.completion = currentTime;
      calculateProcessMetrics(process);

      segments.push({
        processId: process.id,
        start,
        end: currentTime,
        duration: process.burst,
        idle: false,
      });
    });

    return summarize(queue, segments, "FCFS");
  }

  function sjf(processes) {
    const list = normalizeProcesses(processes);
    const segments = [];
    const pending = [...list].sort(byArrivalThenOrder);
    const ready = [];
    let currentTime = 0;
    let completed = 0;

    while (completed < list.length) {
      while (pending.length && pending[0].arrival <= currentTime) {
        ready.push(pending.shift());
      }

      if (!ready.length) {
        const nextArrival = pending[0].arrival;
        addIdleSegment(segments, currentTime, nextArrival);
        currentTime = nextArrival;
        continue;
      }

      ready.sort((a, b) => a.burst - b.burst || a.arrival - b.arrival || a.order - b.order);
      const process = ready.shift();
      const start = currentTime;
      currentTime += process.burst;
      process.completion = currentTime;
      calculateProcessMetrics(process);
      completed += 1;

      segments.push({
        processId: process.id,
        start,
        end: currentTime,
        duration: process.burst,
        idle: false,
      });
    }

    return summarize(list, segments, "SJF (Non-preemptive)");
  }

  function priorityScheduling(processes) {
    const list = normalizeProcesses(processes);
    const segments = [];
    const pending = [...list].sort(byArrivalThenOrder);
    const ready = [];
    let currentTime = 0;
    let completed = 0;

    while (completed < list.length) {
      while (pending.length && pending[0].arrival <= currentTime) {
        ready.push(pending.shift());
      }

      if (!ready.length) {
        const nextArrival = pending[0].arrival;
        addIdleSegment(segments, currentTime, nextArrival);
        currentTime = nextArrival;
        continue;
      }

      ready.sort((a, b) => a.priority - b.priority || a.arrival - b.arrival || a.order - b.order);
      const process = ready.shift();
      const start = currentTime;
      currentTime += process.burst;
      process.completion = currentTime;
      calculateProcessMetrics(process);
      completed += 1;

      segments.push({
        processId: process.id,
        start,
        end: currentTime,
        duration: process.burst,
        idle: false,
      });
    }

    return summarize(list, segments, "Priority Scheduling");
  }

  function roundRobin(processes, quantum) {
    const timeSlice = Number(quantum);
    if (!Number.isFinite(timeSlice) || timeSlice <= 0) {
      throw new Error("Quantum phai lon hon 0.");
    }

    const list = normalizeProcesses(processes);
    const segments = [];
    const pending = [...list].sort(byArrivalThenOrder);
    const ready = [];
    let currentTime = 0;
    let completed = 0;

    while (completed < list.length) {
      while (pending.length && pending[0].arrival <= currentTime) {
        ready.push(pending.shift());
      }

      if (!ready.length) {
        const nextArrival = pending[0].arrival;
        addIdleSegment(segments, currentTime, nextArrival);
        currentTime = nextArrival;
        continue;
      }

      const process = ready.shift();
      const start = currentTime;
      const runTime = Math.min(process.remaining, timeSlice);
      currentTime += runTime;
      process.remaining -= runTime;

      segments.push({
        processId: process.id,
        start,
        end: currentTime,
        duration: runTime,
        idle: false,
      });

      while (pending.length && pending[0].arrival <= currentTime) {
        ready.push(pending.shift());
      }

      if (process.remaining > 0) {
        ready.push(process);
      } else {
        process.completion = currentTime;
        calculateProcessMetrics(process);
        completed += 1;
      }
    }

    return summarize(list, segments, `Round Robin (q = ${timeSlice})`);
  }

  function getColorMap(processes) {
    return processes.reduce((map, process, index) => {
      map[process.id] = COLORS[index % COLORS.length];
      return map;
    }, {});
  }

  function simulateScheduling(algorithm, processes, options) {
    switch (algorithm) {
      case "fcfs":
        return fcfs(processes);
      case "sjf":
        return sjf(processes);
      case "rr":
        return roundRobin(processes, options && options.quantum);
      case "priority":
        return priorityScheduling(processes);
      default:
        throw new Error("Thuat toan khong duoc ho tro.");
    }
  }

  function buildVisualizationModel(result) {
    return {
      ...result,
      colors: getColorMap(result.processes),
    };
  }

  global.SchedulerCore = {
    simulateScheduling,
    buildVisualizationModel,
  };
})(window);
