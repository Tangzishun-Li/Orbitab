
/* ===== MODULE: search-enhanced.js */
/**
 * SearchEnhanced 模块 - 星读书签管理器增强搜索与重复检测
 * 
 * 功能：
 * 1. 全文搜索：跨 title / url / tags / notes / content 字段检索
 * 2. 增强重复检测：URL 归一化 + 标题相似度（Levenshtein 距离）
 * 
 * @module SearchEnhanced
 * @version 1.0.0
 */

(function(global) {
    'use strict';

    // ==================== 常量配置 ====================
    const CONFIG = {
        LEVENSHTEIN_THRESHOLD: 3,
        MAX_CONTENT_LENGTH: 50000,
        SEARCH_MIN_CHARS: 1,
        HIGHLIGHT_PREVIEW_LENGTH: 120,
        SCORE_TITLE_MATCH: 10,
        SCORE_URL_MATCH: 8,
        SCORE_TAGS_MATCH: 6,
        SCORE_NOTES_MATCH: 4,
        SCORE_CONTENT_MATCH: 2
    };

    // ==================== 工具函数 ====================

    /**
     * 计算两个字符串之间的 Levenshtein 编辑距离
     * @param {string} a - 字符串 A
     * @param {string} b - 字符串 B
     * @returns {number} 编辑距离
     */
    function levenshtein(a, b) {
        if (!a || !b) return (a || b ? (a || b).length : 0);
        
        a = String(a);
        b = String(b);
        
        const lenA = a.length;
        const lenB = b.length;
        
        if (lenA === 0) return lenB;
        if (lenB === 0) return lenA;
        
        let prevRow = new Array(lenB + 1);
        let currRow = new Array(lenB + 1);
        
        for (let j = 0; j <= lenB; j++) {
            prevRow[j] = j;
        }
        
        for (let i = 1; i <= lenA; i++) {
            currRow[0] = i;
            for (let j = 1; j <= lenB; j++) {
                const cost = a[i - 1] === b[j - 1] ? 0 : 1;
                currRow[j] = Math.min(
                    prevRow[j] + 1,
                    currRow[j - 1] + 1,
                    prevRow[j - 1] + cost
                );
            }
            const temp = prevRow;
            prevRow = currRow;
            currRow = temp;
        }
        
        return prevRow[lenB];
    }

    /**
     * 归一化 URL（移除协议、www、尾部斜杠、查询参数）
     * @param {string} url - 原始 URL
     * @returns {string} 归一化后的 URL
     */
    function normalizeUrl(url) {
        if (!url) return '';
        return url
            .toLowerCase()
            .replace(/^https?:\/\//, '')
            .replace(/^www\./, '')
            .replace(/#.*$/, '')
            .replace(/\/$/, '');
    }

    /**
     * 归一化标题（移除多余空格、标点、转小写）
     * @param {string} title - 原始标题
     * @returns {string} 归一化后的标题
     */
    function normalizeTitle(title) {
        if (!title) return '';
        return title
            .toLowerCase()
            .replace(/[，。、；：？！…—·ˉˇ¨""''々～‖∶""''｜〃〔〕〈〉《》「」『』．〖〗【】（）［］｛｝]/g, '')
            .replace(/[,.;:!?\-_|/\\()[\]{}<>@#$%^&*+=~`"'\x27]/g, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    /**
     * 获取所有书签数据
     * @returns {Array} 书签数组
     */
    function getBookmarks() {
        if (global.DB && global.DB.bookmarks) {
            return global.DB.bookmarks;
        }
        return [];
    }

    // ==================== 搜索索引 ====================

    /**
     * 获取搜索索引（所有可搜索字段的组合文本）
     * @returns {Map<number, string>} 书签 ID -> 搜索文本映射
     */
    function getSearchIndex() {
        const bookmarks = getBookmarks();
        const index = new Map();
        
        bookmarks.forEach(function(bm) {
            if (!bm || bm.id == null) return;
            
            const fields = [];
            if (bm.title) fields.push(bm.title);
            if (bm.url) fields.push(bm.url);
            if (bm.notes) fields.push(bm.notes);
            if (bm.content) {
                const contentStr = typeof bm.content === 'string' 
                    ? bm.content.substring(0, CONFIG.MAX_CONTENT_LENGTH)
                    : JSON.stringify(bm.content);
                fields.push(contentStr);
            }
            if (Array.isArray(bm.tags)) {
                fields.push(bm.tags.join(' '));
            } else if (typeof bm.tags === 'string') {
                fields.push(bm.tags);
            }
            
            index.set(bm.id, fields.join(' ').toLowerCase());
        });
        
        return index;
    }

    // ==================== 全文搜索 ====================

    /**
     * 全文搜索 - 跨所有字段检索
     * @param {string} query - 搜索关键词
     * @param {Object} options - 搜索选项
     * @param {boolean} [options.caseSensitive=false] - 是否区分大小写
     * @param {boolean} [options.exactMatch=false] - 是否精确匹配
     * @param {number} [options.limit=50] - 返回结果数量限制
     * @returns {Array<Object>} 搜索结果数组
     */
    function searchAll(query, options) {
        options = options || {};
        var caseSensitive = options.caseSensitive || false;
        var exactMatch = options.exactMatch || false;
        var limit = options.limit || 50;
        
        if (!query || query.trim().length < CONFIG.SEARCH_MIN_CHARS) {
            return [];
        }
        
        var bookmarks = getBookmarks();
        var results = [];
        var searchTerm = caseSensitive ? query : query.toLowerCase();
        
        for (var i = 0; i < bookmarks.length; i++) {
            var bm = bookmarks[i];
            if (!bm) continue;
            
            var score = 0;
            var matchFields = [];
            
            var fields = [
                { name: 'title', value: bm.title, weight: CONFIG.SCORE_TITLE_MATCH },
                { name: 'url', value: bm.url, weight: CONFIG.SCORE_URL_MATCH },
                { name: 'tags', value: Array.isArray(bm.tags) ? bm.tags.join(' ') : (bm.tags || ''), weight: CONFIG.SCORE_TAGS_MATCH },
                { name: 'notes', value: bm.notes, weight: CONFIG.SCORE_NOTES_MATCH },
                { name: 'content', value: typeof bm.content === 'string' ? (bm.content || '').substring(0, CONFIG.MAX_CONTENT_LENGTH) : '', weight: CONFIG.SCORE_CONTENT_MATCH }
            ];
            
            for (var f = 0; f < fields.length; f++) {
                var field = fields[f];
                if (!field.value) continue;
                
                var fieldText = caseSensitive ? String(field.value) : String(field.value).toLowerCase();
                var matchFound = false;
                
                if (exactMatch) {
                    if (fieldText === searchTerm) {
                        matchFound = true;
                        score += field.weight * 2;
                    }
                } else {
                    var idx = fieldText.indexOf(searchTerm);
                    if (idx !== -1) {
                        matchFound = true;
                        score += field.weight;
                        if (idx === 0) score += field.weight;
                    }
                }
                
                if (matchFound) {
                    matchFields.push(field.name);
                }
            }
            
            if (score > 0) {
                results.push({
                    bookmark: bm,
                    score: score,
                    matchFields: matchFields
                });
            }
        }
        
        results.sort(function(a, b) {
            return b.score - a.score;
        });
        
        if (limit > 0 && results.length > limit) {
            results = results.slice(0, limit);
        }
        
        return results;
    }

    // ==================== 增强重复检测 ====================

    /**
     * 查找重复书签 - 结合 URL 归一化 + 标题相似度
     * @returns {Array<Object>} 重复书签组数组
     */
    function findEnhancedDupes() {
        var bookmarks = getBookmarks();
        var groups = [];
        var processed = new Set();
        
        var urlMap = new Map();
        bookmarks.forEach(function(bm, idx) {
            if (!bm) return;
            var normUrl = normalizeUrl(bm.url || '');
            if (!normUrl) return;
            
            if (!urlMap.has(normUrl)) {
                urlMap.set(normUrl, []);
            }
            urlMap.get(normUrl).push({ bookmark: bm, index: idx });
        });
        
        urlMap.forEach(function(items, url) {
            if (items.length > 1) {
                groups.push({
                    type: 'url',
                    key: url,
                    items: items.map(function(item) { return item.bookmark; }),
                    reason: 'URL 相同',
                    similarity: 1.0
                });
                items.forEach(function(item) {
                    processed.add(item.index);
                });
            }
        });
        
        var remaining = [];
        bookmarks.forEach(function(bm, idx) {
            if (processed.has(idx) || !bm) return;
            remaining.push({ bookmark: bm, index: idx });
        });
        
        for (var i = 0; i < remaining.length; i++) {
            if (processed.has(remaining[i].index)) continue;
            
            var group = [remaining[i]];
            var normTitleI = normalizeTitle(remaining[i].bookmark.title || '');
            
            for (var j = i + 1; j < remaining.length; j++) {
                if (processed.has(remaining[j].index)) continue;
                
                var normTitleJ = normalizeTitle(remaining[j].bookmark.title || '');
                if (!normTitleI || !normTitleJ) continue;
                
                var distance = levenshtein(normTitleI, normTitleJ);
                
                if (distance <= CONFIG.LEVENSHTEIN_THRESHOLD) {
                    group.push(remaining[j]);
                    processed.add(remaining[j].index);
                }
            }
            
            if (group.length > 1) {
                var maxDistance = 0;
                for (var g = 1; g < group.length; g++) {
                    var d = levenshtein(
                        normalizeTitle(group[0].bookmark.title || ''),
                        normalizeTitle(group[g].bookmark.title || '')
                    );
                    if (d > maxDistance) maxDistance = d;
                }
                
                var similarity = 1 - (maxDistance / Math.max(
                    normalizeTitle(group[0].bookmark.title || '').length,
                    1
                ));
                
                groups.push({
                    type: 'title',
                    key: normTitleI,
                    items: group.map(function(item) { return item.bookmark; }),
                    reason: '标题相似（距离 ≤ ' + CONFIG.LEVENSHTEIN_THRESHOLD + '）',
                    similarity: Math.max(0, similarity),
                    maxDistance: maxDistance
                });
                processed.add(remaining[i].index);
            }
        }
        
        groups.sort(function(a, b) {
            return b.similarity - a.similarity;
        });
        
        return groups;
    }

    // ==================== 导出 ====================

    global.SearchEnhanced = {
        searchAll: searchAll,
        findEnhancedDupes: findEnhancedDupes,
        levenshtein: levenshtein,
        normalizeTitle: normalizeTitle,
        normalizeUrl: normalizeUrl,
        getSearchIndex: getSearchIndex,
        CONFIG: CONFIG
    };

})(window);

// ==================== 配套 CSS 样式 ====================
(function() {
    var styleId = 'se-module-styles';
    if (document.getElementById(styleId)) return;
    
    var style = document.createElement('style');
    style.id = styleId;
    style.textContent = [
        '.se-search-results{padding:12px;background:var(--se-bg,var(--surface-color,#fff));border:1px solid var(--se-border,var(--border-color,#e0e0e0));border-radius:8px;max-height:600px;overflow-y:auto;}',
        '.se-search-results .se-result-item{padding:10px 12px;border-bottom:1px solid var(--se-divider,var(--divider-color,#f0f0f0));transition:background .2s ease;}',
        '.se-search-results .se-result-item:hover{background:var(--se-hover,var(--hover-color,#f5f5f5));}',
        '.se-search-results .se-result-title{font-weight:600;color:var(--se-title,var(--text-primary,#333));margin-bottom:4px;}',
        '.se-search-results .se-result-score{font-size:12px;color:var(--se-score,var(--text-secondary,#888));margin-left:8px;}',
        '.se-search-results .se-match-field{display:inline-block;font-size:11px;padding:1px 6px;margin:2px 4px 2px 0;background:var(--se-badge-bg,var(--accent-light,#e3f2fd));color:var(--se-badge-text,var(--accent-color,#1976d2));border-radius:3px;}',
        '.se-dupe-group{margin-bottom:16px;padding:14px 16px;background:var(--se-dupe-bg,var(--surface-color,#fff));border:1px solid var(--se-border,var(--border-color,#e0e0e0));border-radius:8px;}',
        '.se-dupe-group .se-dupe-header{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--se-divider,var(--divider-color,#f0f0f0));}',
        '.se-dupe-group .se-dupe-reason{font-size:13px;color:var(--se-warning,var(--warning-color,#f57c00));font-weight:500;}',
        '.se-dupe-group .se-dupe-count{font-size:12px;color:var(--se-muted,var(--text-muted,#999));}',
        '.se-similarity{display:inline-block;font-size:11px;font-weight:600;padding:2px 8px;border-radius:10px;background:var(--se-sim-bg,var(--success-light,#e8f5e9));color:var(--se-sim-text,var(--success-color,#388e3c));}',
        '.se-similarity.se-sim-high{background:var(--se-sim-high-bg,#c8e6c9);color:var(--se-sim-high-text,#2e7d32);}',
        '.se-similarity.se-sim-medium{background:var(--se-sim-med-bg,#fff3e0);color:var(--se-sim-med-text,#e65100);}',
        '.se-similarity.se-sim-low{background:var(--se-sim-low-bg,#ffebee);color:var(--se-sim-low-text,#c62828);}',
        '.se-empty{text-align:center;padding:32px 16px;color:var(--se-muted,var(--text-muted,#999));font-size:14px;}'
    ].join('');
    
    document.head.appendChild(style);
})();

