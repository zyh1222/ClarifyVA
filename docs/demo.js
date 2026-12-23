(() => {
  const messages = document.getElementById('messages');
  const options = document.getElementById('options');
  const output = document.getElementById('result');
  const chart = document.getElementById('scores');
  const code = document.getElementById('code');
  const runs = document.getElementById('runs');
  const csvRows = window.studentScores.map(row => row.join(','));
  const csv = ['gender,math score,reading score,writing score', ...csvRows].join('\r\n');
  document.getElementById('csv').href = URL.createObjectURL(new Blob([csv], {type: 'text/csv'}));
  const request = document.getElementById('request').textContent;
  const pairNames = {
    'math-reading': local('Math and reading', '数学和阅读'),
    'math-writing': local('Math and writing', '数学和写作'),
    'reading-writing': local('Reading and writing', '阅读和写作'),
    all: local('All three subjects', '全部三门课'),
  };
  const plotNames = {
    mean: local('Averages', '平均分'),
    scatter: local('Scatter plot', '散点图'),
    regression: local('Regression lines', '回归线'),
    density: local('Density contours', '核密度等高线'),
  };
  const questions = {
    goal: local('Do you want to compare group averages, or see how two scores relate for each student?', '你想比较各组的平均分，还是想看每位学生两门课的成绩之间有什么关系？'),
    pair: local('I’ll keep each student’s scores together. Which two subjects should I compare?', '我会保留每位学生的成绩配对。你想比较哪两门课？'),
    means: local('I’ll calculate a separate average for each group. Which subjects should I include?', '我会按性别分别计算平均分。你想比较哪些科目？'),
    plot: local('What would you like the chart to show most clearly?', '图中你最想看清什么？'),
  };
  const replies = {
    goal: {
      pair: local('Show how two scores relate.', '我想看两科成绩的关系。'),
      means: local('Compare group averages.', '我想比较各组的平均分。'),
    },
    plot: {
      scatter: local('Individual students · Scatter plot', '每位学生的成绩 · 散点图'),
      regression: local('Group trends · Regression lines', '两组的变化趋势 · 回归线'),
      density: local('Score clusters · Density contours', '成绩集中区域 · 核密度图'),
    },
  };
  const plotted = {
    scatter: local('Each point now shows one student’s paired scores. Both groups have an upward trend.', '现在每个点代表一名学生的两科成绩。两组都呈上升趋势。'),
    regression: local('I fitted a line for each group. Both lines slope upward. You can compare the slopes in the notebook.', '我分别拟合了两条回归线。两条线都向上倾斜，可以在笔记本里对比斜率。'),
    density: local('The contours show where scores cluster within each group. Both clusters run from lower left to upper right.', '等高线显示了每组的成绩集中区。两组的分布都从左下方向右上方延伸。'),
    mean: local('The averages show group differences. They hide the pairing between each student’s two scores.', '平均分能比较两组的整体水平。汇总之后，每位学生两科成绩的对应关系就看不到了。'),
  };
  const chartRequests = {
    scatter: local('Use a scatter plot so I can see individual students.', '我想看每个学生的成绩，用散点图吧。'),
    regression: local('Fit a line for each group so I can compare trends.', '请给两组各拟合一条回归线，我想比较趋势。'),
    density: local('Show me where the scores cluster using density contours.', '请用核密度图展示成绩集中在哪些区域。'),
  };

  // Each route keeps its own transcript, notebook and place in the conversation.
  function start(strategy) {
    const direct = strategy === 'direct';
    const firstResponse = direct
      ? local('I took “compare” to mean group averages and plotted all three subjects.', '我把“比较”理解为比较平均分，已经画出了三门课的分组柱状图。')
      : questions.goal;
    return {
      history: [{user: true, text: request}, {text: firstResponse}],
      stage: direct ? 'done' : 'goal',
      pair: direct ? 'all' : null,
      mode: direct ? 'mean' : null,
      outputs: direct ? [{mode: 'mean', pair: 'all'}] : [],
      selectedRun: 0,
    };
  }
  const sessions = {direct: start('direct'), guided: start('guided')};
  let strategy = 'guided';
  let session = sessions.guided;

  function ask(stage) {
    session.stage = stage;
    session.history.push({text: questions[stage]});
  }

  function run(mode) {
    session.mode = mode;
    session.selectedRun = session.outputs.length;
    session.outputs.push({mode, pair: session.pair});
    session.stage = 'done';
    session.history.push({text: plotted[mode]});
  }

  function answer(value, text) {
    const reply = session.stage === 'plot' ? chartRequests[value] : text;
    session.history.push({user: true, text: reply});
    switch (session.stage) {
      case 'goal':
        ask(value);
        break;
      case 'pair':
        session.pair = value;
        ask('plot');
        break;
      case 'means':
        session.pair = value;
        run('mean');
        break;
      case 'plot':
        run(value);
        break;
      case 'done':
        if (value === 'correct') {
          session.pair = 'math-reading';
          run('scatter');
        } else if (value === 'pair') {
          session.pair = null;
          session.mode = null;
          ask('pair');
        } else {
          run(value);
        }
    }
    render(true);
  }

  function addReply(value, text) {
    const button = document.createElement('button');
    button.dataset.reply = value;
    button.textContent = text;
    button.addEventListener('click', () => answer(value, text));
    options.append(button);
  }

  function showOptions() {
    const {stage, mode} = session;
    options.replaceChildren();
    if (stage === 'done') {
      if (mode === 'mean') {
        addReply('correct', local('I meant relationships. Plot math vs. reading for each student by gender.', '我想看两科的关系。请按性别画出每位学生数学和阅读成绩的散点图。'));
      } else {
        for (const [value, name] of Object.entries(plotNames)) {
          if (value !== mode && value !== 'mean') addReply(value, local('Switch to ' + name.toLowerCase() + '.', '换成' + name + '。'));
        }
        if (strategy === 'guided') addReply('pair', local('Compare a different pair.', '我想换两门课比较。'));
      }
      const compare = document.createElement('button');
      compare.className = 'compare-route';
      const next = strategy === 'guided' ? 'direct' : 'guided';
      compare.textContent = next === 'direct' ? local('Compare without clarification →', '对比直接执行 →') : local('Try with ClarifyVA →', '体验主动澄清 →');
      compare.addEventListener('click', () => {
        if (next === 'direct') sessions.direct.selectedRun = 0;
        switchTo(next);
      });
      options.append(compare);
    } else if (stage === 'means' || stage === 'pair') {
      for (const [pair, label] of Object.entries(pairNames)) {
        if (pair !== 'all' || stage === 'means') addReply(pair, label);
      }
    } else {
      for (const [value, label] of Object.entries(replies[stage])) addReply(value, label);
    }
  }

  function showConversation() {
    messages.querySelector('.decision-note')?.remove();
    for (let index = messages.childElementCount; index < session.history.length; index++) {
      const {user, text} = session.history[index];
      const row = document.createElement('div');
      row.className = user ? 'turn user' : 'turn agent';
      const avatar = new Image();
      avatar.src = user ? 'assets/analyst.png' : 'assets/agent.png';
      avatar.alt = '';
      const author = document.createElement('strong');
      author.textContent = user ? local('You', '用户') : local('Agent', '智能体');
      const bubble = document.createElement('p');
      bubble.textContent = text;
      row.append(avatar, author, bubble);
      if (index === 1 && session.history.length === 2) {
        const hint = document.createElement('div');
        hint.className = 'decision-note';
        const heading = document.createElement('strong');
        const direct = strategy === 'direct';
        heading.textContent = direct ? local('Assumption in the code', '代码中的默认假设') : local('Why ask?', '为什么需要确认？');
        const reason = direct
          ? local('The mean() step reduced 1,000 student records to two group averages per subject.', 'mean() 把 1,000 名学生的记录汇总成了每科两个平均数。')
          : local('One plan reduces 1,000 scores to two averages per subject. The other keeps the two scores for each student together.', '一种方案把每科的 1,000 个分数汇总成两个均值。另一种方案保留每位学生两科成绩的对应关系。');
        hint.append(heading, reason);
        row.append(hint);
      }
      messages.append(row);
    }
    showOptions();
    messages.scrollTop = messages.scrollHeight;
  }

  // Tokenize the displayed Python as text so copying it preserves indentation.
  function showCode(source) {
    const tokens = /("[^"\n]*"|\b(?:import|from|as|for|in)\b|\b\w+(?=\())/g;
    code.replaceChildren();
    const lines = source.split('\n');
    lines.forEach((line, index) => {
      const row = document.createElement('span');
      if (/^means = |^x, y = |^sns\.|^groups = |^scores = |^ +plt.contour/.test(line)) {
        row.className = 'decision-line';
      }
      line.split(tokens).forEach((piece, i) => {
        if (i % 2 === 0) {
          row.append(piece);
          return;
        }
        const token = document.createElement('span');
        token.className = piece.startsWith('"') ? 'string' : 'python';
        token.textContent = piece;
        row.append(token);
      });
      code.append(row);
      if (index < lines.length - 1) code.append('\n');
    });
    code.parentElement.scrollTop = code.parentElement.scrollLeft = 0;
  }

  function config() {
    const selected = session.stage === 'done' ? session.outputs[session.selectedRun] : session;
    const [x, y] = selected.pair.split('-');
    return {x, y, mode: selected.mode, zh};
  }

  function showPreview() {
    let source = 'import pandas as pd\n\ndf = pd.read_csv("StudentsPerformance.csv")\n';
    const plan = document.getElementById('plan');
    if (session.stage === 'means') {
      source += 'groups = df.groupby("gender")\n';
      plan.textContent = local('Group the records by gender and calculate means for the subjects you choose.', '按性别分组，计算所选科目的平均分。');
    } else if (session.stage === 'pair') {
      source += 'scores = df.filter(regex=" score$")\n';
      plan.textContent = local('Keep individual records and compare two subjects within each group.', '保留每名学生的记录，按性别比较两门课的成绩。');
    } else if (session.stage === 'plot') {
      const {x, y} = config();
      source += `x, y = "${x} score", "${y} score"\npairs = df[["gender", x, y]]\n`;
      plan.textContent = pairNames[session.pair] + local(' · Choose a chart to display the paired scores by gender.', ' · 选择一种图形，按性别展示这两科成绩的关系。');
    } else {
      plan.textContent = local('The data has three subjects and a gender column. Choose a comparison in the chat to complete the plan.', '数据包含三科成绩和性别信息。请在对话中选择比较方式，帮助智能体确定分析方案。');
    }
    showCode(source + 'df.head(4)');
  }

  function showNotebook() {
    const done = session.stage === 'done';
    code.classList.toggle('averaged', done && session.outputs[session.selectedRun].mode === 'mean');
    runs.hidden = !done || session.outputs.length < 2;
    document.getElementById('filename').hidden = !runs.hidden;
    runs.replaceChildren(...session.outputs.map(({mode, pair}, i) => {
      const option = new Option(`[${i + 1}] ${plotNames[mode]} · ${pairNames[pair]}`, String(i));
      option.title = option.text;
      return option;
    }));
    runs.value = String(session.selectedRun);
    document.getElementById('preview').hidden = done;
    output.hidden = !done;
    document.getElementById('cell-number').textContent = done ? `In [${session.selectedRun + 1}]` : 'In [ ]';
    const status = document.getElementById('status');
    status.textContent = done ? local('Result', '分析结果') : local('Draft · awaiting reply', '草稿 · 等待回复');
    status.classList.toggle('ready', done);
    document.querySelector('[data-jump="notebook"]').textContent = done ? local('View code and chart ↓', '查看代码和图表 ↓') : local('Preview the notebook ↓', '查看笔记本草稿 ↓');
    if (!done) {
      showPreview();
      return;
    }
    const {code: source, insight} = window.scoreAnalysis(config());
    showCode(source);
    const selected = session.outputs[session.selectedRun];
    document.getElementById('plot-title').textContent = selected.mode === 'mean' ? local('Average scores by gender', '各组平均分') : pairNames[selected.pair];
    document.getElementById('insight').textContent = insight;
    window.drawScoreChart(chart, config());
  }

  function render(focus) {
    const firstRun = strategy === 'direct' && session.outputs.length === 1;
    document.querySelector('.workspace').classList.toggle('mismatch', firstRun);
    const label = document.getElementById('reply-label');
    label.textContent = firstRun
      ? local('These averages hide the relationship. Correct the agent’s assumption.', '从平均分看不出两科的关系。你需要补充说明，再运行一次。')
      : local('Your reply', '你的回复');
    showNotebook();
    showConversation();
    if (focus) {
      options.querySelector('button').focus({preventScroll: true});
      if (matchMedia('(max-width: 760px)').matches) {
        document.getElementById('chat').scrollIntoView({block: 'start'});
      }
    }
  }

  runs.addEventListener('change', () => {
    session.selectedRun = Number(runs.value);
    showNotebook();
  });

  function switchTo(next) {
    strategy = next;
    session = sessions[next];
    messages.replaceChildren();
    for (const tab of document.querySelectorAll('[data-strategy]')) {
      tab.setAttribute('aria-pressed', String(tab.dataset.strategy === strategy));
    }
    render(false);
  }

  for (const tab of document.querySelectorAll('[data-strategy]')) {
    tab.addEventListener('click', () => switchTo(tab.dataset.strategy));
  }
  for (const path of document.querySelectorAll('[data-route]')) {
    path.addEventListener('click', () => switchTo(path.dataset.route));
  }
  document.getElementById('restart').addEventListener('click', () => {
    sessions[strategy] = start(strategy);
    switchTo(strategy);
  });
  for (const link of document.querySelectorAll('[data-jump]')) {
    link.addEventListener('click', () => document.getElementById(link.dataset.jump).scrollIntoView());
  }

  const table = document.querySelector('#preview tbody');
  for (const [gender, ...scores] of window.studentScores.slice(0, 4)) {
    const row = table.insertRow();
    const group = gender === 'female' ? local('Female', '女生') : local('Male', '男生');
    for (const field of [group, ...scores]) row.insertCell().textContent = field;
  }
  const previews = [
    ['means-mini', {mode: 'mean', x: 'all'}],
    ['pair-mini', {mode: 'scatter', x: 'math', y: 'reading'}],
  ];
  for (const [id, config] of previews) {
    const canvas = document.getElementById(id);
    new ResizeObserver(() => window.drawScoreChart(canvas, {...config, zh, mini: true})).observe(canvas);
  }
  new ResizeObserver(() => {
    if (!output.hidden) window.drawScoreChart(chart, config());
  }).observe(chart);
  render(false);
})();
