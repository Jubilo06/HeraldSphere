// src/components/PostForm.jsx
import React, { useState, useEffect, useContext, useCallback, useRef } from 'react';
import { useNavigate, useParams, Navigate } from 'react-router-dom';
import ReactDOM from 'react-dom';
import imageCompression from 'browser-image-compression';
import ReactQuill, { Quill }  from 'react-quill-new';
// import ImageResize from 'quill-image-resize-module'; 
import BlotFormatter from 'quill-blot-formatter-2'; 
import 'react-quill-new/dist/quill.snow.css';
import { AuthContext } from './AuthContext';
import axios from 'axios'; // Ensure axios is imported for direct calls like image upload
import api from './Api'; // Use your configured axios instance for post CRUD
import '../App.css'

// Quill.register('modules/blotFormatter', BlotFormatter);
const Formatter = BlotFormatter.default || BlotFormatter;
Quill.register('modules/blotFormatter', Formatter);

function WriterPostForm() {
  const { id } = useParams(); // Get ID from URL for editing
  const navigate = useNavigate();
  const { user, isAuthenticated, isLoading } = useContext(AuthContext); // Get user from context

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  const [mainImageUrl, setMainImageUrl] = useState(''); // For the URL of the main image
const [mainImageFile, setMainImageFile] = useState(null); // For the actual file to upload
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false); // For form submission and initial fetch
  const [error, setError] = useState(null);
  const [showDraftModal, setShowDraftModal] = useState(false);
const [tempDraft, setTempDraft] = useState(null);
const hasCheckedDraft = useRef(false); // Prevents the double-check
const quillRef = useRef(null);


  const categories = ['Science', 'Business', 'Technology', 'Health', 'Sports', 'Opinion', 'Other'];
  const isEditMode = !!id; // True if 'id' param exists
  const TOOLBAR_LABELS = {
  'ql-bold': 'Bold',
  'ql-italic': 'Italic',
  'ql-underline': 'Underline',
  'ql-strike': 'Strikethrough',
  'ql-blockquote': 'Blockquote',
  'ql-list': { 'ordered': 'Ordered List', 'bullet': 'Bullet List' },
  'ql-indent': { '-1': 'Decrease Indent', '+1': 'Increase Indent' },
  'ql-link': 'Insert Link',
  'ql-image': 'Insert Image',
  'ql-video': 'Insert Video (YouTube/Vimeo URL)',
  'ql-header': { '1': 'Heading 1', '2': 'Heading 2', 'false': 'Paragraph (Normal)' },
  'ql-clean': 'Remove Formatting',
  'ql-table': 'Insert / Manage Table',
  'ql-align': { 
    'left': 'Left Align', 
    'center': 'Center Align', 
    'right': 'Right Align', 
    'justify': 'Justify' 
  },
};
useEffect(() => {
  const addTooltips = () => {
    const toolbar = document.querySelector('.ql-toolbar');
    if (!toolbar) return;

    // Handle Buttons
    const buttons = toolbar.querySelectorAll('button');
    buttons.forEach(btn => {
      const className = Array.from(btn.classList).find(c => TOOLBAR_LABELS[c]);
       if (className) {
        let value = btn.value;

        // SPECIFIC FIX FOR ALIGN LEFT:
        // If it's an align button and the value is empty, set it to 'left'
        if (className === 'ql-align' && !value) {
          value = 'left';
        }

        const label = typeof TOOLBAR_LABELS[className] === 'object' 
                      ? TOOLBAR_LABELS[className][value || 'false'] 
                      : TOOLBAR_LABELS[className];
        
        if (label) btn.setAttribute('title', label);
      }
    });

    // Handle Dropdowns (Pickers)
    const pickers = toolbar.querySelectorAll('.ql-picker');
    pickers.forEach(picker => {
      const className = Array.from(picker.classList).find(c => TOOLBAR_LABELS[c]);
      if (className) {
        const label = TOOLBAR_LABELS[className]['1'] || 'Format';
        picker.setAttribute('title', label);
      }
    });
  };

  // Small delay to ensure Quill has finished rendering the toolbar
  const timer = setTimeout(addTooltips, 500);
  return () => clearTimeout(timer);
}, []);


// Intelligent Word Table Sanitizer & Grid Reconciler
// const cleanWordTableHtml = (html) => {
//   // 1. Remove Word conditional comments, XML namespaces, and style tags
//   const sanitized = html
//     .replace(/<!--[\s\S]*?-->/gi, '')
//     .replace(/<!\[if[\s\S]*?<!\[endif\]>/gi, '')
//     .replace(/<!\[endif\]>/gi, '')
//     .replace(/<xml[\s\S]*?<\/xml>/gi, '')
//     .replace(/<style[\s\S]*?<\/style>/gi, '')
//     .replace(/<o:p[\s\S]*?<\/o:p>/gi, '')
//     .replace(/&nbsp;/gi, ' ');

//   const parser = new DOMParser();
//   const doc = parser.parseFromString(sanitized, 'text/html');

//   // 2. Select the real data table (ignore 1x1 outer layout wrappers from Word)
//   const allTables = Array.from(doc.querySelectorAll('table'));
//   if (allTables.length === 0) return null;

//   const validTables = allTables.filter((t) => t.querySelectorAll('tr').length > 1);
//   const targetTable = validTables[0] || allTables[0];

//   // 3. Extract rows and strip spacer/zero-height rows
//   const trElements = Array.from(targetTable.querySelectorAll('tr')).filter((tr) => {
//     return tr.getAttribute('height') !== '0' && tr.style.height !== '0px';
//   });

//   if (trElements.length === 0) return null;

//   // 4. Extract cell contents and clean up inline Word styles
//   const rawRows = trElements.map((tr) => {
//     const cells = Array.from(tr.querySelectorAll('th, td'));
//     return cells.map((cell) => {
//       // Clean Word attributes
//       cell.querySelectorAll('*').forEach((el) => {
//         el.removeAttribute('class');
//         el.removeAttribute('style');
//         el.removeAttribute('width');
//         el.removeAttribute('height');
//         el.removeAttribute('valign');
//         el.removeAttribute('align');
//       });

//       // Join multiple paragraphs in a single cell with <br/>
//       const paragraphs = Array.from(cell.querySelectorAll('p, div'))
//         .map((p) => p.innerHTML.trim())
//         .filter(Boolean);

//       let content = paragraphs.length > 1 ? paragraphs.join('<br/>') : cell.innerHTML.trim();
//       content = content.replace(/<br\s*\/?>\s*$/gi, '').trim();

//       return {
//         html: content,
//         text: cell.textContent.trim(),
//       };
//     });
//   });

//   // 5. Determine the true column count (for this table: 3 columns)
//   // Calculate the most frequent non-empty cell count across all rows
//   const counts = rawRows.map((r) => r.filter((c) => c.text !== '').length);
//   const frequency = {};
//   let targetCols = 3;
//   let maxFreq = 0;

//   counts.forEach((c) => {
//     if (c >= 2) {
//       frequency[c] = (frequency[c] || 0) + 1;
//       if (frequency[c] > maxFreq) {
//         maxFreq = frequency[c];
//         targetCols = c;
//       }
//     }
//   });

//   // 6. Normalize every row to fit the exact 3-column structure
//   const normalizedRows = rawRows.map((row, rowIdx) => {
//     // Keep non-empty cells
//     const nonEmpties = row.filter((c) => c.text !== '');

//     // Case A: Header row (e.g., ["Macroeconomics", "Microeconomics"])
//     // Prepend empty string so they align with Columns 2 & 3
//     if (rowIdx === 0 && nonEmpties.length === targetCols - 1) {
//       return ['', ...nonEmpties.map((c) => c.html)];
//     }

//     // Case B: Row with split cells (e.g. Asks row with 4 cells)
//     // Merge overflow cells into Column 3
//     if (nonEmpties.length > targetCols) {
//       const col1 = nonEmpties[0].html;
//       const col2 = nonEmpties[1].html;
//       const col3 = nonEmpties.slice(2).map((c) => c.html).join('<br/>');
//       return [col1, col2, col3];
//     }

//     // Case C: Standard 3-column row
//     if (nonEmpties.length === targetCols) {
//       return nonEmpties.map((c) => c.html);
//     }

//     // Fallback: Pad or trim to targetCols
//     const result = row.map((c) => c.html);
//     while (result.length < targetCols) result.push('');
//     return result.slice(0, targetCols);
//   });

//   // 7. Construct a pristine, clean HTML table
//   let tableHtml = '<table style="width: 100%; border-collapse: collapse; margin: 1.5rem 0;"><tbody>';
//   normalizedRows.forEach((row, rowIdx) => {
//     tableHtml += '<tr>';
//     row.forEach((cellHtml) => {
//       const isHeader = rowIdx === 0;
//       const tag = isHeader ? 'th' : 'td';
//       const bgStyle = isHeader ? 'background-color: #f8fafc; font-weight: bold;' : '';
//       tableHtml += `<${tag} style="border: 1px solid #cbd5e1; padding: 10px 14px; vertical-align: top; ${bgStyle}">${cellHtml || '<br/>'}</${tag}>`;
//     });
//     tableHtml += '</tr>';
//   });
//   tableHtml += '</tbody></table><p><br/></p>';

//   return tableHtml;
// };

// Content-First Word Table Reconstructor (Strict 3-Column Enforcement)
// const cleanWordTableHtml = (html) => {
//   // 1. Remove Word junk, XML comments, and non-breaking spaces
//   const sanitized = html
//     .replace(/<!--[\s\S]*?-->/gi, '')
//     .replace(/<!\[if[\s\S]*?<!\[endif\]>/gi, '')
//     .replace(/<!\[endif\]>/gi, '')
//     .replace(/<xml[\s\S]*?<\/xml>/gi, '')
//     .replace(/<style[\s\S]*?<\/style>/gi, '')
//     .replace(/<o:p[\s\S]*?<\/o:p>/gi, '')
//     .replace(/&nbsp;/gi, ' ')
//     .replace(/\u00a0/g, ' ');

//   const parser = new DOMParser();
//   const doc = parser.parseFromString(sanitized, 'text/html');

//   // Find the table with data
//   const allTables = Array.from(doc.querySelectorAll('table'));
//   if (allTables.length === 0) return null;
//   const targetTable = allTables.find((t) => t.querySelectorAll('tr').length > 1) || allTables[0];

//   const trElements = Array.from(targetTable.querySelectorAll('tr')).filter((tr) => {
//     return tr.getAttribute('height') !== '0' && tr.style.height !== '0px';
//   });

//   if (trElements.length === 0) return null;

//   // 2. Extract ONLY cells with visible text
//   const rowsWithContent = trElements.map((tr) => {
//     const rawCells = Array.from(tr.querySelectorAll('th, td'));
//     const contentCells = [];

//     rawCells.forEach((cell) => {
//       // Clean inline attributes
//       cell.querySelectorAll('*').forEach((el) => {
//         el.removeAttribute('class');
//         el.removeAttribute('style');
//         el.removeAttribute('width');
//         el.removeAttribute('height');
//       });

//       // Extract multiple paragraphs/divs and join with a bullet (NO <br/> tags)
//       const paragraphs = Array.from(cell.querySelectorAll('p, div'))
//         .map((p) => p.textContent.trim())
//         .filter(Boolean);

//       let textContent = paragraphs.length > 0 ? paragraphs.join(' • ') : cell.textContent.trim();
//       textContent = textContent.replace(/\s+/g, ' ').trim();

//       if (textContent.length > 0) {
//         contentCells.push(textContent);
//       }
//     });

//     return contentCells;
//   }).filter((row) => row.length > 0);

//   if (rowsWithContent.length === 0) return null;

//   // 3. Map strictly into a 3-column matrix
//   const targetCols = 3;

//   const normalizedRows = rowsWithContent.map((row, rowIdx) => {
//     // Case A: Header row with only 2 items (Macroeconomics & Microeconomics)
//     // Add empty cell at index 0 so they align over columns 2 and 3
//     if (row.length === 2 && rowIdx === 0) {
//       return ['', row[0], row[1]];
//     }

//     // Case B: Row with 4 items (Word split questions into two cells)
//     // Merge them into Col 3 with a bullet separator (prevents Quill cell split)
//     if (row.length > targetCols) {
//       const col0 = row[0];
//       const col1 = row[1];
//       const col2 = row.slice(2).join(' • ');
//       return [col0, col1, col2];
//     }

//     // Case C: Standard 3 items
//     if (row.length === targetCols) {
//       return row;
//     }

//     // Fallback: Pad or trim to exactly 3 items
//     const cells = [...row];
//     while (cells.length < targetCols) cells.push('');
//     return cells.slice(0, targetCols);
//   });

//   // 4. Generate clean 3-column HTML table
//   const colWidths = ['20%', '40%', '40%'];
//   let tableHtml = '<table style="width: 100%; border-collapse: collapse; margin: 1.5rem 0; table-layout: fixed;"><tbody>';

//   normalizedRows.forEach((row, rowIdx) => {
//     const isHeader = rowIdx === 0;
//     tableHtml += '<tr>';

//     row.forEach((cellText, colIdx) => {
//       const tag = isHeader ? 'th' : 'td';
//       const width = colWidths[colIdx] ? `width: ${colWidths[colIdx]};` : '';
//       const bg = isHeader ? 'background-color: #f8fafc; font-weight: 700;' : '';
//       const align = isHeader && colIdx > 0 ? 'text-align: center;' : 'text-align: left;';
//       const font = !isHeader && colIdx === 0 ? 'font-weight: 600;' : '';

//       tableHtml += `<${tag} style="border: 1px solid #cbd5e1; padding: 10px 14px; vertical-align: top; ${width} ${bg} ${align} ${font} word-break: break-word;">${cellText || '&nbsp;'}</${tag}>`;
//     });

//     tableHtml += '</tr>';
//   });

//   tableHtml += '</tbody></table><p><br/></p>';
//   return tableHtml;
// };

// Content-First Word Table Reconstructor (Strict 3-Column TD Matrix)
const cleanWordTableHtml = (html) => {
  // 1. Clean Word junk, XML comments, and non-breaking spaces
  const sanitized = html
    .replace(/<!--[\s\S]*?-->/gi, '')
    .replace(/<!\[if[\s\S]*?<!\[endif\]>/gi, '')
    .replace(/<!\[endif\]>/gi, '')
    .replace(/<xml[\s\S]*?<\/xml>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<o:p[\s\S]*?<\/o:p>/gi, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\u00a0/g, ' ');

  const parser = new DOMParser();
  const doc = parser.parseFromString(sanitized, 'text/html');

  const allTables = Array.from(doc.querySelectorAll('table'));
  if (allTables.length === 0) return null;
  const targetTable = allTables.find((t) => t.querySelectorAll('tr').length > 1) || allTables[0];

  const trElements = Array.from(targetTable.querySelectorAll('tr')).filter((tr) => {
    return tr.getAttribute('height') !== '0' && tr.style.height !== '0px';
  });

  if (trElements.length === 0) return null;

  // 2. Extract visible text from each row
  const rowsWithContent = trElements
    .map((tr) => {
      const rawCells = Array.from(tr.querySelectorAll('th, td'));
      const contentCells = [];

      rawCells.forEach((cell) => {
        const paragraphs = Array.from(cell.querySelectorAll('p, div'))
          .map((p) => p.textContent.trim())
          .filter(Boolean);

        let text = paragraphs.length > 0 ? paragraphs.join(' ') : cell.textContent.trim();
        text = text.replace(/\s+/g, ' ').trim();

        if (text.length > 0) {
          contentCells.push(text);
        }
      });

      return contentCells;
    })
    .filter((row) => row.length > 0);

  if (rowsWithContent.length === 0) return null;

  // 3. Map into the exact 3-column structure
  const normalizedRows = rowsWithContent.map((row) => {
    // Header Row Detection: contains Macroeconomics or Microeconomics
    const hasMacro = row.some((t) => /macroeconomics/i.test(t));
    const hasMicro = row.some((t) => /microeconomics/i.test(t));

    if (hasMacro || hasMicro) {
      const macroText = row.find((t) => /macroeconomics/i.test(t)) || 'Macroeconomics';
      const microText = row.find((t) => /microeconomics/i.test(t)) || 'Microeconomics';
      return ['', macroText, microText];
    }

    // "Asks" Row: Word split the two questions into 4 cells total
    if (row.length > 3) {
      const col0 = row[0];
      const col1 = row[1];
      // Stack the questions with <br/> so they render on two lines
      const col2 = row.slice(2).join('<br/>');
      return [col0, col1, col2];
    }

    // Standard 3-column rows (View, Measured by, Reported by)
    if (row.length === 3) {
      return row;
    }

    // Fallback: Pad or slice to exactly 3 columns
    const cells = [...row];
    while (cells.length < 3) cells.push('');
    return cells.slice(0, 3);
  });

  // 4. Build Table using ONLY <td> tags (Quill compatible)
  const colWidths = ['20%', '40%', '40%'];
  let tableHtml = '<table style="width: 100%; border-collapse: collapse; margin: 1.5rem 0; table-layout: fixed;"><tbody>';

  normalizedRows.forEach((row, rowIdx) => {
    const isHeader = rowIdx === 0;
    tableHtml += '<tr>';

    row.forEach((cellContent, colIdx) => {
      const width = colWidths[colIdx] ? `width: ${colWidths[colIdx]};` : '';
      const bg = isHeader ? 'background-color: #f8fafc; font-weight: 700;' : '';
      const align = isHeader && colIdx > 0 ? 'text-align: center;' : 'text-align: left;';
      const font = !isHeader && colIdx === 0 ? 'font-weight: 600;' : '';

      tableHtml += `<td style="border: 1px solid #cbd5e1; padding: 10px 14px; vertical-align: top; ${width} ${bg} ${align} ${font} word-break: break-word;">${cellContent || '&nbsp;'}</td>`;
    });

    tableHtml += '</tr>';
  });

  tableHtml += '</tbody></table><p><br/></p>';
  return tableHtml;
};


useEffect(() => {
  if (!quillRef.current) return;
  const quill = quillRef.current.getEditor();
  const root = quill.root;

  const handlePaste = (e) => {
    const clipboardData = e.clipboardData || window.clipboardData;
    if (!clipboardData) return;

    const pastedHtml = clipboardData.getData('text/html');

    if (pastedHtml && (pastedHtml.includes('<table') || pastedHtml.includes('mso-') || pastedHtml.includes('MsoTable'))) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      const cleanedTable = cleanWordTableHtml(pastedHtml);

      if (cleanedTable) {
        const range = quill.getSelection(true) || { index: quill.getLength(), length: 0 };
        quill.clipboard.dangerouslyPasteHTML(range.index, cleanedTable, 'user');
        quill.setSelection(range.index + cleanedTable.length, 0, 'silent');
      }
    }
  };

  // The 'true' argument ensures this captures before Quill's built-in listener
  root.addEventListener('paste', handlePaste, true);

  return () => {
    root.removeEventListener('paste', handlePaste, true);
  };
}, []);

  useEffect(() => {
    if (!isEditMode && !isLoading && !hasCheckedDraft.current) {
    const savedDraft = localStorage.getItem('herald_sphere_draft');
    if (savedDraft) {
      try {
        const parsed = JSON.parse(savedDraft);
        // Only show modal if there is actual content to restore
        if (parsed.dTitle || parsed.dContent) {
          setTempDraft(parsed);
          setShowDraftModal(true);
        }
      } catch (e) {
        console.error("Failed to parse draft", e);
      }
    }
    hasCheckedDraft.current = true; // Mark as checked so it doesn't run again
  }
  }, [isEditMode, isLoading]);

  // --- 2. AUTO-SAVE LOGIC (Whenever content changes) ---
  useEffect(() => {
    if (!isEditMode && (title || content || category || customCategory)) {
      const draft = {
        dTitle: title,
        dContent: content,
        dCategory: category,
        dCustom: customCategory
      };
      localStorage.setItem('herald_sphere_draft', JSON.stringify(draft));
    }
  }, [title, content, category, customCategory, isEditMode]);

  

  // --- Initial Fetch for Edit Mode ---
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      navigate('/login');
      return;
    }

    if (isEditMode && !isLoading && isAuthenticated && user) {
      setIsEditing(true);
      setLoading(true);
      setError(null);
      api.get(`/api/posts/${id}`)
        .then(response => {
          const post = response.data;
          if (user.role === 'user' && post.author !== user._id) {
            setError("You are not authorized to edit this post.");
            navigate('/my-posts');
            return;
          }

          if (categories.includes(post.category)) {
            setCategory(post.category);
          } else {
            setCategory('Other');
            setCustomCategory(post.category);
          }
          setTitle(post.title);
          setContent(post.content);
          setMainImageUrl(post.mainImageUrl || '');
        })
        .catch(err => {
          setError(err.response?.data?.message || 'Failed to fetch post.');
          if (err.response?.status === 404 || err.response?.status === 403) {
            navigate(user.role === 'admin' ? '/admin/posts' : '/my-posts');
          }
        })
        .finally(() => setLoading(false));
    }
  }, [id, isEditMode, navigate, user, isAuthenticated, isLoading]);

  const handleRestoreDraft = (shouldRestore) => {
  if (shouldRestore && tempDraft) {
    setTitle(tempDraft.dTitle || '');
    setContent(tempDraft.dContent || '');
    setCategory(tempDraft.dCategory || '');
    setCustomCategory(tempDraft.dCustom || '');
  } else {
    // If they choose 'No', clear the draft so they aren't asked again
    localStorage.removeItem('herald_sphere_draft');
  }
  setShowDraftModal(false);
  setTempDraft(null);
};


  // --- ReactQuill Modules and Image Handler ---
  const modules = React.useMemo(() => ({
    table: true,
    toolbar: {
      container: [
        [{ 'header': [1, 2, 3, false] }],
        ['bold', 'italic', 'underline', 'strike', 'blockquote'],
        [{ 'list': 'ordered' }, { 'list': 'bullet' },  
           { 'indent': '-1' }, { 'indent': '+1' }],
           [{ 'align': '' },
           { 'align': 'center' }, { 'align': 'right' }, { 'align': 'justify' }],
        ['link', 'image', 'video'],
        [{ table: true }],
        ['clean']
      ],
      handlers: {
        image:  function () {
          const quill = this.quill;

          // We use the 'true' argument to force focus if possible
          const range = quill.getSelection(true);
          // const savedIndex = range ? range.index : quill.getLength(); 
           const index = range ? range.index : quill.getLength();
          const input = document.createElement('input');
          input.setAttribute('type', 'file');
          input.setAttribute('accept', 'image/*');
          input.click();

          input.onchange = async () => {
            const file = input.files[0];
            if (file) {
               console.log(`Original size: ${(file.size / 1024 / 1024).toFixed(2)} MB`);
              setError(null);
              // setLoading(true);
             
              // COMPRESSION LOGIC
            const options = {
              maxSizeMB: 1,          // Max 1MB
              maxWidthOrHeight: 1920, // Resize if larger
              useWebWorker: true
            };

              // const formData = new FormData();
              // formData.append('image', file);
              const token = localStorage.getItem('token');
              if (!token) {
                  setError('Not authenticated. Please log in to upload images.');
                  return; // Don't even try to upload
              }
              
              try {
            const compressedFile = await imageCompression(file, options);
            console.log(`Compressed size: ${(compressedFile.size / 1024 / 1024).toFixed(2)} MB`);
            const formData = new FormData();
            formData.append('image', compressedFile);

            const response = await api.post('/api/upload-image', formData, {
              headers: { 'Content-Type': 'multipart/form-data' },
              timeout: 90000 // 1 minute
            });

            const imageUrl = response.data.imageUrl;

            // 2. IMPORTANT: Wake up the editor first
      // quill.focus();
            // --- THE DELTA FIX ---
      // Instead of insertEmbed (which triggers selection logic), we update the content directly.
      // This tells Quill: "Go to position X, and insert an image."
      quill.updateContents({
        ops: [
          { retain: index },       // Skip to the correct position
          { insert: { image: imageUrl } } // Insert the image blot
        ]
      }, 'user'); // 'user' source tracks this as a user change

            
      setTimeout(() => {
        try {
          quill.focus();
          quill.setSelection(index + 1,0, 'silent');
        } catch (err) {
          console.warn("Handled addRange error: Selection could not be restored, but image was saved.");
        }
      }, 100);

          } catch (err) {
            console.error(err);

            if (typeof setError === 'function') {
              setError('Image upload failed. The file might be too large or the server is unreachable.');
            }
          } 
            }
          };
        },
      },
    },

      blotFormatter: {}, 
    clipboard: {
      matchVisual: false,
    },
  }), []);

   const handleSubmit = async (e,  targetStatus = 'draft') => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const finalCategory = category === 'Other' ? customCategory : category;

    if (!title || !content || !finalCategory) {
      setError('Please fill in all fields (Title, Content, and Category).');
      setLoading(false);
      return;
    }

    let finalMainImageUrl = mainImageUrl;
    if (mainImageFile) {
    try {
      const options = {
        maxSizeMB: 2, // Aim for 2MB for the high-quality featured image
        maxWidthOrHeight: 1920,
        useWebWorker: true
      };
      
      const compressedFeaturedFile = await imageCompression(mainImageFile, options);
      
      const formData = new FormData();
      formData.append('image', compressedFeaturedFile); // Send the compressed one!

      const response = await api.post('/api/upload-image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 120000,
        withCredentials: true,
      });
      finalMainImageUrl = response.data.imageUrl;
    } catch (uploadError) {
      // --- FIX: Specific Error Message for the User ---
      const errorMsg = uploadError.response?.data?.message || "Featured image upload failed.";
      setError(`Upload Error: ${errorMsg}`);
      setLoading(false);
      return;
    }
    }

    const postData = {
      title,
      content,
      category: finalCategory, // Corrected to use finalCategory
      mainImageUrl: finalMainImageUrl,
      status: targetStatus // SEND STATUS TO BACKEND
    };

    try {
      if (isEditMode) {
        await api.put(`/api/posts/${id}`, postData);
      } else {
        await api.post('/api/posts', postData);
        // --- 3. CLEAR DRAFT ON SUCCESS ---
        localStorage.removeItem('herald_sphere_draft');
      }
      navigate(user.role === 'admin' ? '/admin/posts' : '/my-posts');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit post.');
    } finally {
      setLoading(false);
    }
  };


  // --- Render Logic ---
  if (isLoading) return <div>Loading user authentication...</div>; // Show loading for AuthContext
  if (!isAuthenticated) return <Navigate to="/login" replace />; // Should be handled by ProtectedRoute
  if (loading && isEditMode) return <div className="h-screen flex items-center justify-center bg-white"><div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
  <div>Loading post for editing...</div>;
  </div>;   
  
  if (loading && !isEditMode) return <div className="h-screen flex items-center justify-center bg-white"><div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
   <div>Submitting post...</div>;
  </div>;    

  const formTitle = isEditMode
    ? (user?.role === 'admin' ? 'Edit Any Post' : 'Edit Your Post')
    : (user?.role === 'admin' ? 'Create New Post (Admin)' : 'Submit New Post');
  
  return (
    
    <div className="max-w-5xl mx-auto p-6">

      {showDraftModal && (
        <div className="fixed inset-0 z-100 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm transition-all">
          <div className="bg-white rounded-[2.5rem] p-10 max-w-md w-full shadow-2xl border border-slate-100 transform scale-100 animate-in zoom-in-95 duration-300">
            <div className="w-20 h-20 bg-indigo-50 text-indigo-600 rounded-3xl flex items-center justify-center mb-8 mx-auto">
              <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            
            <div className="text-center">
              <h3 className="text-2xl font-black text-slate-900 mb-3 uppercase tracking-tighter">Restore Progress?</h3>
              <p className="text-slate-500 text-sm leading-relaxed mb-10">
                Herald Sphere found an draft in your local storage. Would you like to resume your writing?
              </p>
            </div>

            <div className="flex flex-col gap-3">
              <button 
                onClick={() => handleRestoreDraft(true)}
                className="w-full bg-indigo-600 text-white py-4 rounded-2xl font-bold text-xs uppercase tracking-widest hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 active:scale-95"
              >
                Yes, Restore Draft
              </button>
              <button 
                onClick={() => handleRestoreDraft(false)}
                className="w-full bg-slate-50 text-slate-400 py-4 rounded-2xl font-bold text-xs uppercase tracking-widest hover:bg-slate-100 transition-all active:scale-95"
              >
                No, Start Fresh
              </button>
            </div>
          </div>
        </div>
      )}

      <h2 className='text-4xl text-slate-900 font-black mb-10 tracking-tight'>{formTitle}</h2>
      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Title Input */}
        <div className="form-group flex flex-col gap-2">
          <label className="text-xs font-bold uppercase tracking-widest text-slate-500" htmlFor="title">Post Title</label>
          <input
            type="text"
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full text-2xl font-bold border-b-2 border-slate-200 focus:border-indigo-500 outline-none pb-2 transition-colors"
            placeholder="Enter title here..."
            required
          />
        </div>

        {/* Category Select */}
        <div className="form-group flex flex-col md:flex-row gap-4 items-end">
          <div className="flex-1 w-full">
            <label className="text-xs font-bold uppercase tracking-widest text-slate-500 block mb-2" htmlFor="category">Category</label>
            <select
              id="category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full p-3 border border-slate-200 rounded-xl bg-white outline-none focus:ring-2 focus:ring-indigo-500/20"
              required
            >
              <option value="">Select a Category</option>
              {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
            </select>
          </div>

          {category === 'Other' && (
            <div className="flex-1 w-full animate-in slide-in-from-left duration-300">
               <label className="text-[10px] font-bold uppercase text-indigo-600 block mb-2">Custom Category Name</label>
              <input
                type="text"
                placeholder="Type category..."
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                className="w-full p-3 border border-indigo-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500/20"
                required
              />
            </div>
          )}
        </div>

        {/* Quill Editor */}
        <div className="form-group flex flex-col gap-2">
          <label className="text-xs font-bold uppercase tracking-widest text-slate-500" htmlFor="content">Article Content</label>
          <ReactQuill
            ref={quillRef}
            value={content}
            onChange={setContent}
            modules={modules}
            theme="snow"
            placeholder="Write your article or paste tables here..."
            className="quill-editor bg-white rounded-xl overflow-hidden border border-slate-200"
          />
        </div>

        {/* Featured Image Styled Section */}
        <div className="p-8 bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl">
           <label className="text-xs font-bold uppercase tracking-widest text-slate-500 block mb-4">Featured Image</label>
           <div className="flex flex-col items-center gap-4">
              <label className="w-full h-32 border-2 border-dotted border-slate-300 rounded-2xl flex flex-col items-center justify-center cursor-pointer hover:bg-slate-100 transition">
                 <svg className="w-8 h-8 text-slate-400 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
                 <span className="text-sm text-slate-500">{mainImageFile ? mainImageFile.name : "Click to select featured image"}</span>
                 <input type="file" className="hidden" accept="image/*" onChange={(e) => { setMainImageFile(e.target.files[0]); setMainImageUrl(''); }} />
              </label>

              {(mainImageUrl || mainImageFile) && (
                <div className="relative mt-4">
                  <img src={mainImageUrl || URL.createObjectURL(mainImageFile)} className="h-48 w-80 object-cover rounded-xl shadow-lg border-4 border-white" alt="Preview" />
                  <button type="button" onClick={() => { setMainImageUrl(''); setMainImageFile(null); }} className="absolute -top-2 -right-2 bg-red-500 text-white p-1 rounded-full shadow-md hover:bg-red-600">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"/></svg>
                  </button>
                </div>
              )}
           </div>
        </div>

        {/* Action Buttons & Save Indicator */}
        {error && <p className="text-red-500 font-bold bg-red-50 p-4 rounded-xl border border-red-100">Error: {error}</p>}
        
        <div className="flex flex-col md:flex-row items-center gap-6 pt-6">
          <button 
            type="submit" 
            disabled={loading}
            className="px-10 py-4 bg-slate-900 text-white rounded-full font-bold uppercase tracking-widest text-xs hover:bg-indigo-600 transition-all shadow-xl shadow-slate-200 disabled:bg-slate-400"
          >
            {loading ? 'Processing...' : (isEditMode ? 'Update Dispatch' : 'Publish Article')}
          </button>
          
          <button
            type="button"
            onClick={() => navigate(user?.role === 'admin' ? '/admin/posts' : '/my-posts')}
            className="text-xs font-bold uppercase tracking-widest text-slate-400 hover:text-red-500 transition-colors"
          >
            Discard
          </button>

          {/* 4. AUTO-SAVE INDICATOR */}
          {!isEditMode && (
            <div className="flex items-center gap-2 ml-auto">
               <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
               <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Draft Auto-Saved</span>
            </div>
          )}
        </div>
        <div className="flex gap-4">
          <button 
            onClick={(e) => handleSubmit(e, 'draft')}
            className="px-6 py-3 border border-slate-200 text-slate-600 rounded-full font-bold text-[10px] uppercase tracking-widest hover:bg-slate-50"
          >
            Save as Draft
          </button>
          <button 
            onClick={(e) => handleSubmit(e, 'pending')}
            className="px-8 py-3 bg-indigo-600 text-white rounded-full font-black text-[10px] uppercase tracking-widest hover:shadow-lg shadow-indigo-200"
          >
            Submit for Review
          </button>
        </div>
      </form>
    </div>
  );
}

export default WriterPostForm;