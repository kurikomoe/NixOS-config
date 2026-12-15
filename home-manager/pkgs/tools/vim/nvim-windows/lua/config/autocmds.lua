local group = vim.api.nvim_create_augroup("UserEditing", { clear = true })
vim.api.nvim_create_autocmd("FileType", {
  group = group,
  pattern = "make",
  callback = function(args)
    vim.bo[args.buf].expandtab = false
  end,
})

-- Undotree 等插件会先给临时面板命名，再设置 buftype。只处理磁盘上的文件。
local function is_file(buf)
  return vim.bo[buf].buftype == "" and vim.fn.filereadable(vim.api.nvim_buf_get_name(buf)) == 1
end
vim.api.nvim_create_autocmd("BufWinLeave", {
  group = group,
  callback = function(args)
    if is_file(args.buf) then
      vim.cmd("silent! mkview")
    end
  end,
})
vim.api.nvim_create_autocmd("BufWinEnter", {
  group = group,
  callback = function(args)
    if is_file(args.buf) then
      pcall(vim.cmd.loadview) -- 首次打开时还没有保存过视图。
    end
  end,
})

vim.api.nvim_create_autocmd({ "BufRead", "BufNewFile" }, {
  group = group,
  pattern = "*.*.age",
  callback = function(args)
    local ext = vim.fn.fnamemodify(args.file, ":r:e")
    local aliases =
      { py = "python", js = "javascript", ts = "typescript", md = "markdown", yml = "yaml" }
    vim.bo[args.buf].filetype = aliases[ext] or ext
  end,
})
