(() => {
  const columns = { math: 1, reading: 2, writing: 3 };
  const colors = { female: '#267bb9', male: '#f58228' };

  function fitLine(points) {
    const meanX = points.reduce((sum, p) => sum + p.x, 0) / points.length;
    const meanY = points.reduce((sum, p) => sum + p.y, 0) / points.length;
    let xx = 0, yy = 0, xy = 0;
    for (const { x, y } of points) {
      xx += (x - meanX) ** 2;
      yy += (y - meanY) ** 2;
      xy += (x - meanX) * (y - meanY);
    }
    const slope = xy / xx;
    const xs = points.map(p => p.x);
    return {
      slope, intercept: meanY - slope * meanX, r: xy / Math.sqrt(xx * yy),
      start: Math.min(...xs), end: Math.max(...xs),
    };
  }

  function drawAxes(ctx, plot, xLabel, yLabel) {
    const { left, top, width, height, compact } = plot;
    const right = left + width;
    const bottom = top + height;
    if (plot.mini) {
      ctx.strokeStyle = '#53576a';
      ctx.beginPath();
      ctx.moveTo(left, top);
      ctx.lineTo(left, bottom);
      ctx.lineTo(right, bottom);
      ctx.stroke();
      return;
    }
    ctx.font = (compact ? '10px' : '11px') + ' system-ui, sans-serif';
    ctx.fillStyle = '#64677F';
    ctx.strokeStyle = '#E8EAF2';
    ctx.textBaseline = 'middle';
    ctx.beginPath();
    for (let value = 0; value <= 100; value += 20) {
      const x = left + value * width / 100;
      const y = bottom - value * height / 100;
      if (xLabel) {
        ctx.moveTo(x, top);
        ctx.lineTo(x, bottom);
        ctx.textAlign = 'center';
        ctx.fillText(value, x, bottom + 14);
      }
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
      ctx.textAlign = 'right';
      ctx.fillText(value, left - 8, y);
    }
    ctx.stroke();
    ctx.font = (compact ? '500 11px' : '500 12px') + ' system-ui, sans-serif';
    ctx.textAlign = 'center';
    if (xLabel) ctx.fillText(xLabel, left + width / 2, bottom + 34);
    ctx.save();
    ctx.translate(9, top + height / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(yLabel, 0, 0);
    ctx.restore();
  }

  // Bivariate Gaussian KDE on a one-point grid. Both groups use the same
  // four-point bandwidth. Each contour represents a fraction of its group's peak.
  function densityGrid(points) {
    const kernel = Array.from({ length: 17 }, (_, d) => Math.exp(-0.5 * (d / 4) ** 2));
    const grid = Array.from({ length: 101 }, () => new Float64Array(101));
    let peak = 0, peakX = 0, peakY = 0;
    for (const { x, y } of points) {
      for (let j = Math.max(0, y - 16); j <= Math.min(100, y + 16); j++) {
        for (let i = Math.max(0, x - 16); i <= Math.min(100, x + 16); i++) {
          grid[j][i] += kernel[Math.abs(x - i)] * kernel[Math.abs(y - j)];
          if (grid[j][i] > peak) {
            peak = grid[j][i];
            peakX = i;
            peakY = j;
          }
        }
      }
    }
    return { grid, peak, peakX, peakY };
  }

  function drawDensity(ctx, {grid, peak}, color, sx, sy) {
    const wash = document.createElement('canvas');
    wash.width = wash.height = 101;
    const paint = wash.getContext('2d');
    paint.fillStyle = color;
    for (let y = 0; y <= 100; y++) {
      for (let x = 0; x <= 100; x++) {
        paint.globalAlpha = 0.6 * grid[y][x] / peak;
        paint.fillRect(x, y, 1, 1);
      }
    }
    ctx.save();
    ctx.scale(sx, sy);
    ctx.drawImage(wash, -0.5, -0.5, 101, 101);
    ctx.restore();

    // Interpolate contour crossings on each edge of each grid cell.
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = color;
    for (const fraction of [0.08, 0.2, 0.4, 0.65, 0.88]) {
      const level = peak * fraction;
      const contour = new Path2D();
      for (let y = 0; y < 100; y++) {
        for (let x = 0; x < 100; x++) {
          const a = grid[y][x], b = grid[y][x + 1];
          const c = grid[y + 1][x + 1], d = grid[y + 1][x];
          const crossings = [];
          if ((a >= level) !== (b >= level)) crossings.push([x + (level - a) / (b - a), y]);
          if ((b >= level) !== (c >= level)) crossings.push([x + 1, y + (level - b) / (c - b)]);
          if ((c >= level) !== (d >= level)) crossings.push([x + (level - d) / (c - d), y + 1]);
          if ((d >= level) !== (a >= level)) crossings.push([x, y + (level - a) / (d - a)]);
          for (let i = 0; i < crossings.length; i += 2) {
            contour.moveTo(...crossings[i]);
            contour.lineTo(...crossings[i + 1]);
          }
        }
      }
      const scaled = new Path2D();
      scaled.addPath(contour, new DOMMatrix().scale(sx, sy));
      ctx.stroke(scaled);
    }
  }

  function subjectMeans(subject) {
    const totals = {female: 0, male: 0};
    const counts = {female: 0, male: 0};
    for (const row of window.studentScores) {
      const gender = row[0];
      totals[gender] += row[columns[subject]];
      counts[gender]++;
    }
    return {subject, female: totals.female / counts.female, male: totals.male / counts.male};
  }

  // The explanatory text and the chart both use these same measurements.
  window.scoreSeries = function ({mode, x, y}) {
    if (mode === 'mean') {
      const subjects = x === 'all' ? Object.keys(columns) : [x, y];
      return { means: subjects.map(subjectMeans) };
    }
    const groups = { female: [], male: [] };
    const points = window.studentScores.map(row => {
      const point = { gender: row[0], x: row[columns[x]], y: row[columns[y]] };
      groups[point.gender].push(point);
      return point;
    });
    const fits = { female: fitLine(groups.female), male: fitLine(groups.male) };
    const densities = mode === 'density'
      ? {female: densityGrid(groups.female), male: densityGrid(groups.male)}
      : null;
    return {points, fits, densities};
  };

  function drawMeans(ctx, plot, means, zh) {
    const subjects = zh
      ? {math: '数学', reading: '阅读', writing: '写作'}
      : {math: 'Math', reading: 'Reading', writing: 'Writing'};
    const groupWidth = plot.width / means.length;
    const barWidth = Math.min(groupWidth * 0.33, 62);
    const gap = plot.mini ? 1 : 3;
    ctx.textAlign = 'center';
    ctx.font = (plot.compact ? '10px' : '12px') + ' system-ui, sans-serif';
    means.forEach((values, index) => {
      const center = (index + 0.5) * groupWidth;
      for (const gender of ['female', 'male']) {
        const left = gender === 'female' ? center - gap / 2 - barWidth : center + gap / 2;
        const height = values[gender] * plot.height / 100;
        ctx.fillStyle = colors[gender];
        ctx.fillRect(left, -height, barWidth, height);
        if (!plot.mini) {
          ctx.fillStyle = '#42475c';
          ctx.fillText(values[gender].toFixed(1), left + barWidth / 2, -height - 10, barWidth + gap);
        }
      }
      if (!plot.mini) ctx.fillText(subjects[values.subject], center, 15);
    });
  }

  window.drawScoreChart = function (canvas, { mode, x, y, zh, mini = false }) {
    const {points, fits, densities, means} = window.scoreSeries({mode, x, y});
    const correlations = fits && { female: fits.female.r, male: fits.male.r };
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return correlations;

    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const ctx = canvas.getContext('2d');
    ctx.scale(canvas.width / width, canvas.height / height);
    const compact = width < 360;
    const left = compact ? 40 : 48;
    const plot = mini
      ? {left: 3.5, top: 3, width: width - 6, height: height - 6.5, mini}
      : {left, top: 10, width: width - left - 14, height: height - (means ? 38 : 55), compact};
    const labels = zh
      ? { math: '数学成绩', reading: '阅读成绩', writing: '写作成绩' }
      : { math: 'Math score', reading: 'Reading score', writing: 'Writing score' };
    if (means) {
      drawAxes(ctx, plot, null, zh ? '平均成绩' : 'Mean score');
      ctx.translate(plot.left, plot.top + plot.height);
      drawMeans(ctx, plot, means, zh);
      return;
    }
    drawAxes(ctx, plot, labels[x], labels[y]);
    ctx.translate(plot.left, plot.top + plot.height);
    const sx = plot.width / 100;
    const sy = -plot.height / 100;
    if (mode !== 'density') {
      ctx.globalAlpha = mode === 'scatter' ? 0.5 : 0.19;
      const radius = mini ? Math.min(1, width / 120) : Math.min(2.5, Math.sqrt(-sx * sy) * 0.72);
      for (const point of points) {
        ctx.fillStyle = colors[point.gender];
        ctx.beginPath();
        ctx.arc(point.x * sx, point.y * sy, radius, 0, 2 * Math.PI);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.beginPath();
    ctx.rect(0, -plot.height, plot.width, plot.height);
    ctx.clip();
    ctx.lineCap = 'round';
    for (const [gender, color] of Object.entries(colors)) {
      if (mode === 'regression') {
        const { slope, intercept, start, end } = fits[gender];
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.moveTo(start * sx, (start * slope + intercept) * sy);
        ctx.lineTo(end * sx, (end * slope + intercept) * sy);
        ctx.stroke();
      } else if (mode === 'density') {
        drawDensity(ctx, densities[gender], color, sx, sy);
      }
    }
    return correlations;
  };
})();
