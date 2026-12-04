import { useState, useRef } from "react";
import { Button, Popper, Paper, ClickAwayListener, Chip } from "@mui/material";
import FilterList from "@mui/icons-material/FilterList";
import Clear from "@mui/icons-material/Clear";
import KeyboardArrowDown from "@mui/icons-material/KeyboardArrowDown";

import SlotPicker from "./slot-picker";

export default function SlotPickerButton({ snapDates, selectedSlotExprs, onSlotChange }) {
    const [open, setOpen] = useState(false);
    const anchorRef = useRef(null);

    const hasSelection = selectedSlotExprs?.length > 0;

    const handleClick = () => {
        setOpen((prevOpen) => !prevOpen);
    };

    const handleClose = () => {
        setOpen(false);
    };

    const handleClearSelection = (e) => {
        e.stopPropagation();
        onSlotChange && onSlotChange(null);
    };

    const handleSlotChange = (slotExpr, multi) => {
        onSlotChange && onSlotChange(slotExpr, multi);
    };

    return (
        <>
            <Button
                ref={anchorRef}
                aria-label="filtre-créneau"
                variant="outlined"
                startIcon={<FilterList />}
                endIcon={ hasSelection ? <Clear data-testid="ClearIcon" onClick={handleClearSelection}/> : <KeyboardArrowDown /> }
                onClick={handleClick}
            >
                {!hasSelection && "Créneau"}
                {hasSelection && selectedSlotExprs.map((expr, i) => (
                    <Chip
                        key={i}
                        label={expr.split(' ').slice(-2).join(' ')}
                        size="small"
                        color="secondary"
                        sx={{ ml: 0.5, height: '20px' }}
                    />
                ))}
            </Button>

            <Popper
                open={open}
                anchorEl={anchorRef.current}
                placement="bottom-start"
                style={{ zIndex: 1300 }}
            >
                <ClickAwayListener onClickAway={handleClose}>
                    <Paper elevation={8} style={{ padding: '6px', overflow: 'auto' }} data-testid="slot-picker-popper">
                        <div className="text-xs text-gray-500 mb-1">Ctrl+clic : ajouter un second créneau</div>
                        <SlotPicker
                            snapDates={snapDates}
                            selectedSlotExprs={selectedSlotExprs}
                            onSlotChange={handleSlotChange}
                        />
                    </Paper>
                </ClickAwayListener>
            </Popper>
        </>
    );
}
