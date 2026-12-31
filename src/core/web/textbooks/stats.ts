import type { Title } from '../../model/book/textbook'

const book = { subject: 'stats', checked: '2026-12-27', edition: null, pages: null, bytes: null, format: 'PDF', access: 'download' } as const
const web = { ...book, format: 'HTML', access: 'online', language: 'zh', pdf: null } as const
const intro = 'https://www.openintro.org/book/os/'
const ahss = 'https://www.openintro.org/book/ahss/'
const os4 = { ...book, original: 'OpenIntro Statistics', edition: '4', level: 'college', source: 'OpenIntro', url: intro } as const
const seeing = 'https://seeing-theory.brown.edu/cn.html'
const applied = 'https://book.stat420.org/'
const stories = 'https://avehtari.github.io/ROS-Examples/'
const whatif = 'https://miguelhernan.org/whatifbook'
const ding = 'https://arxiv.org/abs/2305.18793'
const r4ds = 'https://bookdown.org/wangminjie/R4DS/index.html'
const fpp = 'https://otexts.com/fpp3cn/'

export const stats: Title[] = [
  {
    ...web, id: 'seeing-theory-cn', title: '看见统计', original: 'Seeing Theory', year: null, level: 'middle',
    author: 'Daniel Kunin, Jingru Guo, Tyler Dae Devlin, Daniel Xiang, Zhimei Ren',
    audience: ['想先看图理解统计概念', 'Beginners who want to explore statistics visually'],
    needs: ['会算平均数和百分比', 'Averages and percentages'],
    why: ['可以改动图上的数据，观察方差怎样变化。', 'Change the data in an interactive chart and watch the variance change.'],
    caveat: ['初中先看第 1 章。后面要用到概率，网站里的 PDF 是英文。', 'Start with chapter 1. Later chapters use probability. The site’s PDF is in English.'],
    chapters: {
      statistics: ['第 1 章，期望和方差', 'Ch. 1, expectation and variance'],
      inference: ['第 3–4 章，中心极限定理和置信区间', 'Ch. 3–4, central limit theorem and confidence intervals'],
      bayesstats: ['第 5 章，怎样从先验得到后验', 'Ch. 5, updating a prior to a posterior'],
      regression: ['第 6 章，最小二乘法和相关性', 'Ch. 6, least squares and correlation'],
    },
    url: seeing, evidence: seeing, license: null, source: 'Brown University',
  },
  {
    ...book, id: 'openintro-ahss', title: 'Advanced High School Statistics', original: 'Advanced High School Statistics',
    author: 'Leah Dorazio, David Diez, Mine Çetinkaya-Rundel, Christopher D. Barr', year: 2026, edition: '4', language: 'en', level: 'high',
    audience: ['打算系统学高中统计，或在准备 AP 统计', 'High school students, including AP Statistics students'],
    needs: ['会算比例、解一次方程', 'Ratios and linear equations'],
    why: ['用同一组数据看分布，再比较样本比例和总体比例。网站配有抽样模拟。', 'Work from data displays to sample and population proportions with online sampling simulations.'],
    caveat: ['按美国 AP 统计课程编排。其他考试要另对范围。', 'Follows the US AP Statistics syllabus. Check the coverage for other exams.'],
    chapters: {
      statistics: ['第 1 章，描述一组数据的分布', 'Ch. 1, describing a distribution'],
      inference: ['第 3–4 章，比例和均值的区间估计与检验', 'Ch. 3–4, intervals and tests for proportions and means'],
      regression: ['第 5 章，拟合直线和看残差', 'Ch. 5, fitting a line and examining residuals'],
    },
    url: ahss, pdf: 'https://www.openintro.org/go/?id=ahss4_direct_download',
    license: 'CC BY-SA 3.0', evidence: 'https://www.openintro.org/license/', source: 'OpenIntro',
  },
  {
    ...os4, id: 'openintro-cn', title: 'OpenIntro Statistics · 第 1–6 章中译稿', language: 'zh', year: null,
    author: 'David Diez, Mine Çetinkaya-Rundel, Christopher D. Barr · Shiyao Wang、Xueqi Li 译',
    audience: ['想用中文开始大学统计课', 'Readers starting college statistics in Chinese'],
    needs: ['百分比、代数、基本图表', 'Percentages, algebra and simple charts'],
    why: ['先看数据是怎样收集的，再判断用样本推断总体时可能差多少。', 'Connect data collection to how much uncertainty to expect when estimating from a sample.'],
    caveat: ['译稿只到第 6 章。均值推断和回归在英文全书的第 7–9 章。', 'The draft stops at chapter 6. Inference for means and regression are in chapters 7–9 of the English book.'],
    chapters: {
      statistics: ['第 1–2 章，收集和概括数据', 'Ch. 1–2, collecting and summarizing data'],
      inference: ['第 5–6 章，统计推断和分类数据', 'Ch. 5–6, foundations of inference and categorical data'],
    },
    pdf: 'https://www.openintro.org/go/?id=os4_chinese_translation_ch1-6', license: 'OpenIntro · 官方发布中译稿', evidence: intro,
  },
  {
    ...os4, id: 'openintro-en', title: 'OpenIntro Statistics', language: 'en', year: 2019,
    author: 'David Diez, Mine Çetinkaya-Rundel, Christopher D. Barr',
    audience: ['想从抽样学到多元回归', 'Students going from sampling to multiple regression'],
    needs: ['高中代数和函数图像', 'High school algebra and graphs'],
    why: ['把比例和均值的推断分开讲，能对照着选方法，再用配套数据练回归。', 'Compare inference for proportions and means, then use the lab data to practice regression.'],
    caveat: ['直链是适合读屏软件的版本。请按章节找，页码可能和纸书不同。', 'The link is the screen-reader edition. Use chapter numbers because pagination may differ.'],
    chapters: {
      statistics: ['第 1–2 章，抽样与数据概括', 'Ch. 1–2, sampling and summaries'],
      inference: ['第 5–7 章，区间估计和假设检验', 'Ch. 5–7, intervals and hypothesis tests'],
      regression: ['第 8 章至第 9.1 节，从一元到多元回归', 'Ch. 8 to sec. 9.1, simple and multiple regression'],
      logistic: ['第 9.5 节，逻辑回归入门', 'Sec. 9.5, introduction to logistic regression'],
    },
    pdf: 'https://www.openintro.org/go/?id=os4_for_screen_reader', license: 'CC BY-SA 3.0', evidence: 'https://www.openintro.org/license/',
  },
  {
    ...web, id: 'wang-r4ds', title: '数据科学中的 R 语言', original: '数据科学中的 R 语言', author: '王敏杰', year: 2024, level: 'college',
    audience: ['想用 R 处理自己的数据', 'Students starting hands-on analysis in R'],
    needs: ['能在电脑上安装软件，知道什么是数据表', 'Installing software and working with tables'],
    why: ['从读入数据和画图开始，后面能跟做诺奖得主数据分析。', 'Read and plot data, then explore a case study of Nobel laureates.'],
    caveat: ['篇幅长。后面的模型部分需要统计基础。', 'A long course. Later modeling chapters assume basic statistics.'],
    chapters: {
      analysis: ['第 2、11–16、78 章，从读入数据到实际分析', 'Ch. 2, 11–16 and 78, importing, tidying and exploring data'],
      inference: ['第 53、56 章，双样本 t 检验和统计推断', 'Ch. 53 and 56, two-sample t tests and inference'],
      regression: ['第 51–52 章，线性回归和整理结果', 'Ch. 51–52, linear regression and model output'],
      logistic: ['第 58–59 章，广义线性模型和逻辑回归', 'Ch. 58–59, generalized linear and logistic models'],
      bayesstats: ['第 64–65 章，贝叶斯推断和 Stan', 'Ch. 64–65, Bayesian inference and Stan'],
    },
    url: r4ds, license: null, evidence: r4ds, source: '王敏杰 · 四川师范大学课程',
  },
  {
    ...book, id: 'think-stats', title: 'Think Stats', original: 'Think Stats: Exploratory Data Analysis in Python',
    author: 'Allen B. Downey', year: 2014, edition: '2', language: 'en', level: 'college',
    audience: ['想用 Python 分析真实调查数据', 'Python users who want to analyze real survey data'],
    needs: ['会用 Python 写循环和函数', 'Loops and functions in Python'],
    why: ['导入调查数据，检查取值，再用直方图比较分布。书里有小型编程实验。', 'Import survey data, validate it and compare histograms in short programming experiments.'],
    caveat: ['第 2 版的代码比较早，部分 Python 库的写法已有变化。', 'Some Python library calls in this second edition have changed.'],
    chapters: {
      analysis: ['第 1–2、7 章，整理数据、画图和看变量关系', 'Ch. 1–2 and 7, data preparation, plots and relationships'],
      inference: ['第 8–9 章，估计和假设检验', 'Ch. 8–9, estimation and hypothesis testing'],
      regression: ['第 10–11 章，最小二乘法和回归', 'Ch. 10–11, least squares and regression'],
      forecast: ['第 12 章，时间序列分析', 'Ch. 12, time series analysis'],
    },
    url: 'https://greenteapress.com/wp/think-stats-2e/', pdf: 'https://greenteapress.com/thinkstats2/thinkstats2.pdf',
    bytes: 2088824, format: 'HTML / PDF', license: 'CC BY-NC-SA 4.0', evidence: 'https://greenteapress.com/thinkstats2/html/index.html', source: 'Green Tea Press',
  },
  {
    ...book, id: 'dalpiaz-applied', title: 'Applied Statistics with R', original: 'Applied Statistics with R',
    author: 'David Dalpiaz', year: null, language: 'en', level: 'advanced',
    audience: ['想用 R 拟合和检查回归模型', 'Students fitting and checking regression models in R'],
    needs: ['基础概率和统计，能运行 R 代码', 'Basic probability and statistics, running R code'],
    why: ['把回归模型拟合好之后，还会检查残差，找出可能不合适的假设。', 'After fitting a regression, examine residuals to see where the model assumptions might fail.'],
    caveat: ['讲义还在修订，PDF 排版有些地方不如网页清楚。', 'The notes are a work in progress. Some PDF layouts are clearer online.'],
    chapters: {
      analysis: ['第 2–4 章，R、数据和描述统计', 'Ch. 2–4, R, data and summaries'],
      regression: ['第 7–9、13 章，回归模型和诊断', 'Ch. 7–9 and 13, regression models and diagnostics'],
      inference: ['第 8 章，一元线性回归的统计推断', 'Ch. 8, inference for simple linear regression'],
      logistic: ['第 17 章，逻辑回归', 'Ch. 17, logistic regression'],
    },
    url: applied, pdf: applied + 'applied_statistics.pdf', bytes: 4639422, format: 'HTML / PDF',
    license: 'CC BY-NC-SA 4.0', evidence: applied, source: 'David Dalpiaz · STAT 420',
  },
  {
    ...book, id: 'ros', title: 'Regression and Other Stories', original: 'Regression and Other Stories',
    author: 'Andrew Gelman, Jennifer Hill, Aki Vehtari', year: 2020, language: 'en', level: 'advanced',
    audience: ['想解释模型结果，判断预测是否可靠', 'Students interpreting and evaluating model predictions'],
    needs: ['基础统计，读得懂 R 代码', 'Basic statistics and reading R code'],
    why: ['给出实例的数据和代码，能跟着比较多个模型，再检查缺失值会带来什么影响。', 'Follow the supplied code and data to compare models and investigate missing observations.'],
    caveat: ['限个人阅读下载，不能转发文件或改编。', 'Personal viewing and download only. No redistribution, resale or adaptations.'],
    chapters: {
      regression: ['第 7–8、10–11 章，拟合和检验回归模型', 'Ch. 7–8 and 10–11, fitting and checking regressions'],
      logistic: ['第 13–14 章，拟合和使用逻辑回归', 'Ch. 13–14, fitting and applying logistic regression'],
      causal: ['第 18–19 章，随机实验和用回归估计干预效果', 'Ch. 18–19, randomization and regression for treatment effects'],
      bayesstats: ['第 9 章，预测与贝叶斯推断', 'Ch. 9, prediction and Bayesian inference'],
      analysis: ['第 2、17 章，数据测量和处理缺失值', 'Ch. 2 and 17, measurement and missing values'],
    },
    url: stories, pdf: 'https://users.aalto.fi/~ave/ROS.pdf', bytes: 17320423, pages: 546,
    license: '© Authors · Personal use only', evidence: stories, source: 'Aki Vehtari · Cambridge University Press',
  },
  {
    ...book, id: 'what-if', title: 'Causal Inference: What If', original: 'Causal Inference: What If',
    author: 'Miguel A. Hernán, James M. Robins', year: 2020, language: 'en', level: 'college',
    audience: ['第一次学因果推断，想分清相关和因果', 'Students learning to distinguish association from causation'],
    needs: ['条件概率、均值和抽样', 'Conditional probability, means and sampling'],
    why: ['先问同一个人在不同条件下会怎样，再讨论随机实验为什么能帮我们推断因果。', 'Start with alternative outcomes for the same person and see how randomized experiments help identify effects.'],
    caveat: ['初学先读第 1 部分。第 3 部分处理长期追踪的数据，需要建模基础。', 'Start with part I. Part III assumes modeling skills for longitudinal data.'],
    chapters: { causal: ['第 1 部分，从反事实到随机实验', 'Part I, counterfactuals and randomized experiments'] },
    url: whatif, pdf: 'https://miguelhernan.org/s/hernanrobins_WhatIf_19aug26.pdf', bytes: 11315465,
    license: '© Authors · Free download', evidence: whatif, source: 'Miguel Hernán',
  },
  {
    ...book, id: 'ding-causal', title: 'A First Course in Causal Inference', original: 'A First Course in Causal Inference',
    author: 'Peng Ding', year: 2023, language: 'en', level: 'advanced',
    audience: ['想用数学和数据研究因果关系', 'Students working through the mathematics of causal effects'],
    needs: ['概率、统计推断、线性回归和逻辑回归', 'Probability, inference, linear and logistic regression'],
    why: ['用伯克利研究生录取数据解释辛普森悖论，再做章末题检验自己的判断。', 'Use Berkeley admissions data to explain Simpson’s paradox, then test your reasoning on chapter problems.'],
    caveat: ['链接是作者 2023 年上传的第 2 稿讲义，和正式出版的书可能有差别。', 'These are the author’s 2023 lecture notes, revision 2. The published book may differ.'],
    chapters: { causal: ['第 1–3 章，辛普森悖论、潜在结果和随机化检验', 'Ch. 1–3, Simpson’s paradox, potential outcomes and randomization tests'] },
    url: ding, pdf: 'https://arxiv.org/pdf/2305.18793', bytes: 6037823,
    license: 'CC BY 4.0', evidence: ding, source: 'Peng Ding · arXiv',
  },
  {
    ...web, id: 'fpp-cn', title: '预测：方法与实践', original: 'Forecasting: Principles and Practice',
    author: 'Rob J. Hyndman, George Athanasopoulos · 康雁飞、李丰团队 译', edition: '3', year: 2021, level: 'advanced',
    audience: ['想用过去的数据预测下一段时间的变化', 'Students forecasting from past observations'],
    needs: ['高中代数、基础统计，能运行 R 代码', 'High school algebra, introductory statistics and running R code'],
    why: ['先画图，分辨趋势和季节变化，再比较预测方法的误差。', 'Plot trends and seasonal patterns before comparing forecast errors.'],
    caveat: ['集中讲时间序列，个别章节需要矩阵知识。', 'Focuses on time series. A few chapters require matrix algebra.'],
    chapters: {
      forecast: ['第 2–5、8–9 章，从图形到指数平滑和 ARIMA', 'Ch. 2–5 and 8–9, plots, exponential smoothing and ARIMA'],
      analysis: ['第 2–4 章，探索时间序列的规律', 'Ch. 2–4, exploring time series patterns'],
      regression: ['第 7 章，用回归预测时间序列', 'Ch. 7, forecasting with regression'],
    },
    url: fpp, evidence: fpp + 'preface.html', license: '© OTexts · 免费在线阅读', source: 'OTexts',
  },
]
