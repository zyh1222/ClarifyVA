(() => {
  const names = {math: '数学', reading: '阅读', writing: '写作'};

  function compareMeans(means, zh) {
    const columns = means.map(row => '"' + row.subject + ' score"');
    const code = `import pandas as pd
import matplotlib.pyplot as plt

df = pd.read_csv("StudentsPerformance.csv")
cols = [${columns.join(', ')}]
means = df.groupby("gender")[cols].mean()
means.T.plot.bar(color=["#267bb9", "#f58228"], rot=0)
plt.ylim(0, 100)
plt.show()`;
    const [largest] = means.slice().sort((a, b) =>
      Math.abs(b.female - b.male) - Math.abs(a.female - a.male)
    );
    const female = largest.female.toFixed(1);
    const male = largest.male.toFixed(1);
    const insight = zh
      ? `${names[largest.subject]}的平均分差距最大，女生为 ${female} 分，男生为 ${male} 分。`
      : `The largest gap is in ${largest.subject}. Female students average ${female} points and male students ${male}.`;
    return {code, insight};
  }

  function compareDensity(x, y, densities, zh) {
    const code = `import numpy as np, pandas as pd, matplotlib.pyplot as plt
from scipy.ndimage import gaussian_filter
df = pd.read_csv("StudentsPerformance.csv")
x, y = "${x} score", "${y} score"
colors = {"female": "#267bb9", "male": "#f58228"}
for gender, group in df.groupby("gender"):
    n = np.histogram2d(group[y], group[x], np.arange(102) - .5)[0]
    z = gaussian_filter(n, sigma=4, mode="constant")
    levels = z.max() * np.array([.08, .2, .4, .65, .88])
    plt.contour(z, levels, colors=colors[gender])
plt.gca().set(xlabel=x, ylabel=y)
plt.show()`;
    const {female, male} = densities;
    const insight = zh
      ? `按${names[x]}、${names[y]}的顺序，女生的成绩密度在（${female.peakX}，${female.peakY}）附近最高，男生在（${male.peakX}，${male.peakY}）附近最高。`
      : `The most common score combinations cluster near ${female.peakX} in ${x} and ${female.peakY} in ${y} for female students, and ${male.peakX} and ${male.peakY} for male students.`;
    return {code, insight};
  }

  function compareRelationships(mode, x, y, fits, zh) {
    const regression = mode === 'regression';
    const command = regression
      ? 'sns.lmplot(data=df, x=x, y=y, hue="gender", palette=colors,\n           ci=None, scatter_kws={"alpha": .19})'
      : 'sns.scatterplot(data=df, x=x, y=y, hue="gender",\n                palette=colors, alpha=.5, linewidth=0)';
    const code = `import pandas as pd
import seaborn as sns
import matplotlib.pyplot as plt
df = pd.read_csv("StudentsPerformance.csv")
x, y = "${x} score", "${y} score"
colors = {"female": "#267bb9", "male": "#f58228"}
${command}
plt.axis([0, 100, 0, 100])
plt.show()`;
    let insight;
    if (regression) {
      const female = (fits.female.slope * 10).toFixed(2);
      const male = (fits.male.slope * 10).toFixed(2);
      insight = zh
        ? `按拟合直线估计，${names[x]}每高 10 分，女生的${names[y]}分数平均高 ${female} 分，男生高 ${male} 分。`
        : `For a 10-point increase in ${x}, the fitted ${y} score rises by ${female} points for female students and ${male} for male students.`;
    } else {
      const female = fits.female.r.toFixed(3);
      const male = fits.male.r.toFixed(3);
      insight = zh
        ? `${names[x]}和${names[y]}成绩在两组中均呈正相关。皮尔逊相关系数在女生组为 ${female}，男生组为 ${male}。`
        : `Both groups show a positive association. Pearson’s r is ${female} for female students and ${male} for male students.`;
    }
    return {code, insight};
  }

  window.scoreAnalysis = function ({mode, x, y, zh}) {
    const {means, densities, fits} = window.scoreSeries({mode, x, y});
    if (mode === 'mean') return compareMeans(means, zh);
    if (mode === 'density') return compareDensity(x, y, densities, zh);
    return compareRelationships(mode, x, y, fits, zh);
  };
})();
